import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Switch, Alert, Vibration, TextInput, ActivityIndicator, Linking, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, shadow } from '../theme';
import OsmMap from '../components/OsmMap';
import { apiError } from '../services/api';
import { ridesApi, getMe, getSocket, money, DriverState, Offer, Ride, Me } from '../services/rides';

// Accueil chauffeur : en ligne / hors ligne, stats du jour, demandes de course
// (compte à rebours), course en cours avec carte et étapes.
export default function DashboardScreen({ navigation }: any) {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<DriverState | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [ride, setRide] = useState<Ride | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const watch = useRef<Location.LocationSubscription | null>(null);
  const online = !!state?.online;

  const refresh = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([getMe(), ridesApi.state()]);
      setMe(m); setState(s); setRide(s.currentRide);
      setOffer(s.pendingOffer);
    } catch (e: any) {
      if (e?.response?.status === 403) Alert.alert('Raha Drive', apiError(e));
    }
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useEffect(() => { const t = setInterval(refresh, 12000); return () => clearInterval(t); }, [refresh]);

  // Temps réel
  useEffect(() => {
    let sock: any = null;
    const onOffer = (o: Offer) => { setOffer(o); Vibration.vibrate([0, 400, 200, 400]); };
    const onClosed = (p: { offerId: string }) => setOffer((c) => (c && c.offerId === p.offerId ? null : c));
    const onUpdated = (r: Ride) => setRide((c) => {
      if (!c || c.id !== r.id) return c;
      if (r.status === 'CANCELLED') { Alert.alert('Course annulée', 'Le passager a annulé la course.'); return null; }
      return r;
    });
    getSocket().then((s) => { sock = s; s.on('ride:offer', onOffer); s.on('ride:offer_closed', onClosed); s.on('ride:updated', onUpdated); s.on('connect', refresh); });
    return () => { if (!sock) return; sock.off('ride:offer', onOffer); sock.off('ride:offer_closed', onClosed); sock.off('ride:updated', onUpdated); sock.off('connect', refresh); };
  }, [refresh]);

  // Compte à rebours de l'offre
  useEffect(() => {
    if (!offer) return;
    const tick = () => { const l = Math.max(0, Math.round((new Date(offer.expiresAt).getTime() - Date.now()) / 1000)); setLeft(l); if (l <= 0) setOffer(null); };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [offer?.offerId]);

  // Position envoyée tant que le chauffeur est en ligne
  useEffect(() => {
    if (!online) { watch.current?.remove(); watch.current = null; return; }
    let cancelled = false;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted' || cancelled) return;
      const sock = await getSocket();
      watch.current = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 }, (loc) => {
        const p = { lat: loc.coords.latitude, lng: loc.coords.longitude, heading: loc.coords.heading ?? null, speedKmh: loc.coords.speed != null && loc.coords.speed >= 0 ? loc.coords.speed * 3.6 : null };
        setPos({ lat: p.lat, lng: p.lng });
        if (sock.connected) sock.emit('driver:ping', p); else ridesApi.location(p).catch(() => {});
      });
      if (cancelled) watch.current?.remove();
    })();
    return () => { cancelled = true; watch.current?.remove(); watch.current = null; };
  }, [online]);

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      if (!next) await ridesApi.offline();
      else {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') { Alert.alert('Localisation', 'Autorisez la localisation pour recevoir des courses.'); return; }
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        await ridesApi.online({ vehicleId: state?.vehicleId || state?.vehicles[0]?.id, lat: p.coords.latitude, lng: p.coords.longitude });
      }
      await refresh();
    } catch (e) { Alert.alert('Raha Drive', apiError(e)); } finally { setBusy(false); }
  }

  async function respond(accept: boolean) {
    if (!offer) return;
    setBusy(true);
    try {
      if (accept) { const r = await ridesApi.accept(offer.offerId); setRide(r); } else await ridesApi.decline(offer.offerId);
      setOffer(null);
      await refresh();
    } catch (e) { Alert.alert('Course', apiError(e)); setOffer(null); } finally { setBusy(false); }
  }

  async function act(a: 'arrived' | 'start' | 'complete') {
    if (!ride) return;
    setBusy(true);
    try {
      if (a === 'arrived') setRide(await ridesApi.arrived(ride.id));
      if (a === 'start') { setRide(await ridesApi.start(ride.id, pin.trim())); setPin(''); }
      if (a === 'complete') {
        const done = await ridesApi.complete(ride.id);
        setRide(null);
        Alert.alert('Course terminée', `Vous avez gagné ${money(done.earnings?.net ?? 0, done.currency, me?.currencyDecimals ?? 0)}.`);
        await refresh();
      }
    } catch (e) { Alert.alert('Course', apiError(e)); } finally { setBusy(false); }
  }

  const dec = me?.currencyDecimals ?? 0;
  const cur = me?.currency || '';
  const initial = me?.driver.firstName?.charAt(0) || '?';

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 54, paddingBottom: 130 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />} keyboardShouldPersistTaps="handled">
        <View style={s.top}>
          <Pressable onPress={() => navigation.navigate('Profil')} style={s.avatar}>
            {me?.driver.photoUrl ? <Image source={{ uri: me.driver.photoUrl }} style={s.avatarImg} /> : <Text style={s.avatarText}>{initial}</Text>}
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>Bonjour, {me?.driver.firstName || ''}</Text>
            <Text style={s.role}>Chauffeur Raha Drive</Text>
          </View>
          <Pressable style={s.bell} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={24} color={colors.ink} />
            {!!me?.unreadNotifications && <View style={s.bellBadge}><Text style={s.bellBadgeText}>{Math.min(9, me.unreadNotifications)}</Text></View>}
          </Pressable>
        </View>

        <View style={[s.onlineCard, online ? { backgroundColor: colors.primary } : { backgroundColor: colors.onyx }]}>
          <View style={[s.onlineIcon, { backgroundColor: online ? colors.success : colors.muted }]}><Ionicons name={online ? 'checkmark' : 'power'} size={18} color="#fff" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.onlineTitle}>{online ? 'En ligne' : 'Hors ligne'}</Text>
            <Text style={s.onlineSub}>{online ? 'Vous recevez des demandes' : 'Passez en ligne pour recevoir des demandes'}</Text>
          </View>
          {busy && !offer && !ride ? <ActivityIndicator color="#fff" /> : <Switch value={online} onValueChange={toggle} disabled={busy || !!ride} trackColor={{ true: '#34D399', false: '#6B6585' }} thumbColor="#fff" />}
        </View>

        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statLabel}>Courses</Text><Text style={s.statVal}>{me?.todayRides ?? 0}</Text></View>
          <View style={s.stat}><Text style={s.statLabel}>Gains</Text><Text style={s.statVal} numberOfLines={1} adjustsFontSizeToFit>{money(me?.todayGross ?? 0, cur, dec)}</Text></View>
          <View style={s.stat}><Text style={s.statLabel}>Note</Text><Text style={s.statVal}>{me ? me.ratingAvg.toFixed(1).replace('.', ',') : '—'} <Ionicons name="star" size={15} color={colors.warn} /></Text></View>
        </View>

        {ride ? (
          <View style={[s.panel, shadow]}>
            <Text style={s.panelTitle}>Course en cours</Text>
            <OsmMap
              style={s.map}
              markers={[
                { id: 'p', lat: ride.pickup.lat, lng: ride.pickup.lng, kind: 'pickup', label: 'Départ' },
                { id: 'd', lat: ride.dropoff.lat, lng: ride.dropoff.lng, kind: 'dropoff', label: 'Arrivée' },
                ...(pos ? [{ id: 'me', lat: pos.lat, lng: pos.lng, kind: 'me' as const }] : []),
              ]}
              view={{ key: `${ride.id}-${ride.status}`, fit: [{ lat: ride.pickup.lat, lng: ride.pickup.lng }, { lat: ride.dropoff.lat, lng: ride.dropoff.lng }, ...(pos ? [pos] : [])], padding: { top: 40, bottom: 40, left: 40, right: 40 } }}
              showZoom
            />
            <View style={s.route}>
              <View style={s.dotG} /><Text style={s.routeText} numberOfLines={1}>{ride.pickup.name || 'Point de départ'}</Text>
            </View>
            <View style={s.route}>
              <View style={s.dotP} /><Text style={s.routeText} numberOfLines={1}>{ride.dropoff.name || 'Destination'}</Text>
            </View>
            {ride.passenger && (
              <View style={s.pass}>
                <Ionicons name="person-circle" size={34} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.passName}>{ride.passenger.name}{ride.passengers && ride.passengers > 1 ? ` · ${ride.passengers} pers.` : ''}</Text>
                  <Text style={s.passSub}>{ride.distanceKm} km · {ride.durationMin} min · ★ {ride.passenger.rating}</Text>
                </View>
                {!!ride.passenger.phone && <Pressable style={s.call} onPress={() => Linking.openURL(`tel:${ride.passenger!.phone}`)}><Ionicons name="call" size={18} color="#fff" /></Pressable>}
              </View>
            )}
            {ride.needs && (ride.needs.wheelchair || ride.needs.accessibility || ride.needs.pet || ride.needs.luggage || ride.needs.note) ? (
              <View style={s.needs}><Ionicons name="information-circle" size={18} color={colors.primary} /><Text style={s.needsText}>
                {[ride.needs.wheelchair && 'Fauteuil roulant', ride.needs.accessibility && 'Besoin d\'accessibilité', ride.needs.pet && `Animal (${ride.needs.pet.type || ''} ${ride.needs.pet.size || ''})`, ride.needs.luggage && 'Bagages', ride.needs.note].filter(Boolean).join(' · ')}
              </Text></View>
            ) : null}
            {ride.status === 'DRIVER_ASSIGNED' && <PrimaryBtn label="Je suis arrivé" onPress={() => act('arrived')} busy={busy} />}
            {ride.status === 'DRIVER_ARRIVED' && (
              <>
                <Text style={s.pinLabel}>Code du passager (4 chiffres)</Text>
                <TextInput style={s.pin} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} placeholder="••••" placeholderTextColor={colors.muted} />
                <PrimaryBtn label="Démarrer la course" onPress={() => act('start')} busy={busy} disabled={pin.length !== 4} />
              </>
            )}
            {ride.status === 'IN_PROGRESS' && <PrimaryBtn label="Terminer la course" onPress={() => act('complete')} busy={busy} />}
            {(ride.status === 'DRIVER_ASSIGNED' || ride.status === 'DRIVER_ARRIVED') && (
              <Pressable onPress={() => Alert.alert('Annuler la course ?', 'Le passager sera prévenu.', [{ text: 'Non' }, { text: 'Annuler la course', style: 'destructive', onPress: async () => { try { await ridesApi.cancel(ride.id); setRide(null); refresh(); } catch (e) { Alert.alert('Course', apiError(e)); } } }])}>
                <Text style={s.cancel}>Annuler la course</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            <View style={s.secHead}>
              <Text style={s.sec}>Demandes de course</Text>
              <Pressable onPress={() => navigation.navigate('Courses')}><Text style={s.secLink}>Voir toutes →</Text></Pressable>
            </View>
            {offer ? (
              <View style={[s.offer, shadow]}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={s.pin2}><Ionicons name="location" size={20} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.offerFrom} numberOfLines={1}>{offer.ride.pickup.name || 'Départ'}</Text>
                    <Text style={s.offerTo} numberOfLines={1}>→ {offer.ride.dropoff.name || 'Destination'}</Text>
                    <Text style={s.offerMeta}>{offer.ride.distanceKm} km · {offer.ride.durationMin} min · à {offer.ride.pickupDistanceKm} km de vous</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.offerPrice}>{money(offer.ride.total, offer.ride.currency, dec)}</Text>
                    <Text style={s.offerNet}>Net {money(offer.ride.earningsNet, offer.ride.currency, dec)}</Text>
                  </View>
                </View>
                <View style={s.timer}><View style={[s.timerBar, { width: `${Math.min(100, (left / Math.max(offer.timeoutSec, 1)) * 100)}%` }]} /></View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <Pressable style={s.decline} onPress={() => respond(false)} disabled={busy}><Text style={s.declineText}>Refuser</Text></Pressable>
                  <Pressable style={s.accept} onPress={() => respond(true)} disabled={busy}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={s.acceptText}>Accepter · {left}s</Text>}</Pressable>
                </View>
              </View>
            ) : (
              <View style={s.empty}>
                <Ionicons name={online ? 'radio-outline' : 'moon-outline'} size={34} color={colors.primary} />
                <Text style={s.emptyTitle}>{online ? 'En attente de courses…' : 'Vous êtes hors ligne'}</Text>
                <Text style={s.emptySub}>{online ? 'Restez dans l\'app : les demandes proches de vous arrivent ici.' : 'Activez le bouton « En ligne » pour recevoir des demandes.'}</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function PrimaryBtn({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy: boolean; disabled?: boolean }) {
  return (
    <Pressable style={[s.primary, (busy || disabled) && { opacity: 0.55 }]} onPress={onPress} disabled={busy || disabled}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>{label}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 52, height: 52 },
  avatarText: { fontSize: 22, fontWeight: '800', color: colors.primary },
  hello: { fontSize: 19, fontWeight: '800', color: colors.ink },
  role: { fontSize: 13.5, color: colors.muted, marginTop: 1 },
  bell: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  bellBadge: { position: 'absolute', top: -2, right: -2, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  bellBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  onlineCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.lg, padding: 16 },
  onlineIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  onlineTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  onlineSub: { color: '#E3DAFF', fontSize: 13, marginTop: 2 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 14 },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12 },
  statLabel: { color: colors.muted, fontSize: 13 },
  statVal: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 4 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  sec: { fontSize: 18, fontWeight: '800', color: colors.ink },
  secLink: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  offer: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.line },
  pin2: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  offerFrom: { fontSize: 16, fontWeight: '800', color: colors.ink },
  offerTo: { fontSize: 14, color: colors.ink, marginTop: 2 },
  offerMeta: { fontSize: 12.5, color: colors.muted, marginTop: 4 },
  offerPrice: { fontSize: 17, fontWeight: '800', color: colors.primary },
  offerNet: { fontSize: 12, color: colors.success, marginTop: 2, fontWeight: '700' },
  timer: { height: 5, borderRadius: 3, backgroundColor: colors.line, marginTop: 12, overflow: 'hidden' },
  timerBar: { height: 5, backgroundColor: colors.primary },
  decline: { flex: 1, height: 50, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  declineText: { fontWeight: '800', color: colors.ink, fontSize: 15 },
  accept: { flex: 1.5, height: 50, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontWeight: '800', color: '#fff', fontSize: 15.5 },
  empty: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 26, gap: 6 },
  emptyTitle: { fontSize: 16.5, fontWeight: '800', color: colors.ink, marginTop: 4 },
  emptySub: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  panel: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, marginTop: 18, borderWidth: 1, borderColor: colors.line },
  panelTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  map: { height: 200, borderRadius: radius.md, overflow: 'hidden', marginBottom: 12 },
  route: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  dotG: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#1FB85A' },
  dotP: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  routeText: { flex: 1, fontSize: 15, color: colors.ink, fontWeight: '600' },
  pass: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 10, marginTop: 10 },
  passName: { fontWeight: '800', color: colors.ink, fontSize: 15 },
  passSub: { color: colors.muted, fontSize: 12.5, marginTop: 2 },
  call: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  needs: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10 },
  needsText: { flex: 1, color: colors.ink, fontSize: 13.5 },
  pinLabel: { marginTop: 14, color: colors.muted, fontSize: 13.5 },
  pin: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, padding: 12, fontSize: 24, letterSpacing: 10, textAlign: 'center', marginTop: 6, color: colors.ink },
  primary: { height: 54, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 16.5 },
  cancel: { textAlign: 'center', color: colors.danger, fontWeight: '700', marginTop: 14 },
});
