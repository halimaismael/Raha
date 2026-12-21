import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Alert, ActivityIndicator, Linking, TextInput, Modal, Vibration,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { MAP_PROVIDER } from '../../constants/map';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { ridesApi, DriverState, Ride, RideOffer, apiError } from '../../services/rides';
import { getRideSocket } from '../../services/rideSocket';
import SosButton from '../../components/SosButton';
import StarRating from '../../components/StarRating';

// Espace chauffeur pour les courses à la demande (indépendant ou d'agence) :
//  - passer en ligne avec un véhicule ; la position est envoyée toutes les ~5 s ;
//  - recevoir une course avec un compte à rebours, l'accepter ou la refuser ;
//  - aller chercher le passager, démarrer avec son code, terminer, le noter ;
//  - voir ses gains. Le suivi GPS fonctionne tant que l'app est ouverte.

type Earnings = { rides: number; net: number; commissionPercent: number; currency: string };

export default function DriverModeScreen() {
  const { t } = useTranslation();
  const { country, formatMoney } = useCountry();
  const mapRef = useRef<MapView>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);

  const [state, setState] = useState<DriverState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [offer, setOffer] = useState<RideOffer | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [ride, setRide] = useState<Ride | null>(null);
  const [pin, setPin] = useState('');
  const [finishedRide, setFinishedRide] = useState<Ride | null>(null);
  const [passengerRating, setPassengerRating] = useState(0);
  const [today, setToday] = useState<Earnings | null>(null);
  const [week, setWeek] = useState<Earnings | null>(null);

  const online = !!state?.online;

  const refresh = useCallback(async () => {
    try {
      const s = await ridesApi.driverState();
      setState(s);
      setVehicleId((cur) => cur || s.vehicleId || s.vehicles[0]?.id || null);
      setRide(s.currentRide);
      if (s.pendingOffer) setOffer(s.pendingOffer);
    } catch (err) {
      Alert.alert(t('ride.driver.title'), apiError(err, t('ride.errors.generic')));
    } finally {
      setLoading(false);
    }
    ridesApi.earnings(1).then(setToday).catch(() => {});
    ridesApi.earnings(7).then(setWeek).catch(() => {});
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // Temps réel : offres, annulations, mises à jour de la course
  useEffect(() => {
    let socketRef: any = null;
    const onOffer = (o: RideOffer) => {
      setOffer(o);
      Vibration.vibrate([0, 400, 200, 400]);
    };
    const onOfferClosed = (p: { offerId: string }) => setOffer((cur) => (cur && cur.offerId === p.offerId ? null : cur));
    const onUpdated = (r: Ride) => {
      setRide((cur) => {
        if (!cur || cur.id !== r.id) return cur;
        if (r.status === 'CANCELLED') {
          Alert.alert(t('ride.status.CANCELLED'));
          return null;
        }
        return r;
      });
    };
    getRideSocket().then((s) => {
      socketRef = s;
      s.on('ride:offer', onOffer);
      s.on('ride:offer_closed', onOfferClosed);
      s.on('ride:updated', onUpdated);
      s.on('connect', refresh);
    });
    return () => {
      if (!socketRef) return;
      socketRef.off('ride:offer', onOffer);
      socketRef.off('ride:offer_closed', onOfferClosed);
      socketRef.off('ride:updated', onUpdated);
      socketRef.off('connect', refresh);
    };
  }, []);

  // Compte à rebours de l'offre
  useEffect(() => {
    if (!offer) return;
    const tick = () => {
      const left = Math.max(0, Math.round((new Date(offer.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) setOffer(null);
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [offer?.offerId]);

  // Envoi de la position tant que le chauffeur est en ligne
  useEffect(() => {
    if (!online) {
      watchRef.current?.remove();
      watchRef.current = null;
      return;
    }
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || cancelled) {
        if (status !== 'granted') Alert.alert(t('ride.driver.title'), t('ride.driver.locationNeeded'));
        return;
      }
      const socket = await getRideSocket();
      watchRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
        (loc) => {
          const point = {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            heading: loc.coords.heading ?? null,
            speedKmh: loc.coords.speed != null && loc.coords.speed >= 0 ? loc.coords.speed * 3.6 : null,
          };
          setPosition({ lat: point.lat, lng: point.lng });
          if (socket.connected) socket.emit('driver:ping', point);
          else ridesApi.sendLocation(point).catch(() => {});
        },
      );
      if (cancelled) watchRef.current?.remove();
    })();
    return () => {
      cancelled = true;
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, [online]);

  async function toggleOnline() {
    setBusy(true);
    try {
      if (online) {
        await ridesApi.goOffline();
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(t('ride.driver.title'), t('ride.driver.locationNeeded'));
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        await ridesApi.goOnline({ vehicleId: vehicleId || undefined, lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
      await refresh();
    } catch (err) {
      Alert.alert(t('ride.driver.title'), apiError(err, t('ride.errors.generic')));
    } finally {
      setBusy(false);
    }
  }

  async function respond(accept: boolean) {
    if (!offer) return;
    const current = offer;
    setOffer(null);
    try {
      if (accept) {
        const r = await ridesApi.accept(current.offerId);
        setRide(r);
        setPin('');
      } else {
        await ridesApi.decline(current.offerId);
      }
    } catch (err) {
      Alert.alert(t('ride.driver.newOffer'), apiError(err, t('ride.driver.offerTaken')));
    }
  }

  async function act(action: 'arrived' | 'start' | 'complete') {
    if (!ride) return;
    setBusy(true);
    try {
      if (action === 'arrived') setRide(await ridesApi.arrived(ride.id));
      if (action === 'start') setRide(await ridesApi.start(ride.id, pin.trim()));
      if (action === 'complete') {
        const done = await ridesApi.complete(ride.id);
        setRide(null);
        setFinishedRide(done);
        setPassengerRating(0);
        refresh();
      }
    } catch (err) {
      Alert.alert(t('ride.driver.title'), apiError(err, t('ride.errors.generic')));
    } finally {
      setBusy(false);
    }
  }

  function cancelRide() {
    if (!ride) return;
    Alert.alert(t('ride.driver.cancelTitle'), t('ride.driver.cancelBody'), [
      { text: t('ride.tracking.keep'), style: 'cancel' },
      {
        text: t('ride.tracking.cancelConfirm'), style: 'destructive',
        onPress: async () => {
          try { await ridesApi.driverCancel(ride.id); setRide(null); } catch (err) { Alert.alert('', apiError(err, t('ride.errors.generic'))); }
        },
      },
    ]);
  }

  async function ratePassenger() {
    if (!finishedRide || !passengerRating) return;
    try { await ridesApi.rate(finishedRide.id, { rating: passengerRating }); } catch { /* déjà noté */ }
    setFinishedRide(null);
  }

  function openNavigation(lat: number, lng: number) {
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.ocean} size="large" /></View>;

  const target = ride ? (ride.status === 'IN_PROGRESS' ? ride.dropoff : ride.pickup) : null;
  const region = position
    ? { latitude: position.lat, longitude: position.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }
    : country.map;

  return (
    <View style={styles.container}>
      <MapView ref={mapRef} style={styles.map} provider={MAP_PROVIDER} initialRegion={region} showsUserLocation>
        {ride && <Marker coordinate={{ latitude: ride.pickup.lat, longitude: ride.pickup.lng }} pinColor={colors.lagoon} />}
        {ride && <Marker coordinate={{ latitude: ride.dropoff.lat, longitude: ride.dropoff.lng }} pinColor={colors.coral} />}
      </MapView>

      <View style={styles.header}>
        <View style={[styles.statusDot, { backgroundColor: online ? colors.success : colors.slate }]} />
        <Text style={styles.headerText}>{online ? t('ride.driver.online') : t('ride.driver.offline')}</Text>
        <View style={{ flex: 1 }} />
        {ride && <SosButton rideId={ride.id} />}
      </View>

      <ScrollView style={styles.sheet} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {!ride && (
          <>
            <Text style={typography.h2}>{t('ride.driver.title')}</Text>
            <Text style={[typography.bodyMuted, { marginBottom: 10 }]}>{online ? t('ride.driver.onlineHint') : t('ride.driver.offlineHint')}</Text>
            {state && state.vehicles.length === 0 ? (
              <Text style={styles.warning}>{t('ride.driver.noVehicle')}</Text>
            ) : (
              <>
                <Text style={typography.caption}>{t('ride.driver.vehicle')}</Text>
                <View style={styles.vehicles}>
                  {state?.vehicles.map((v) => (
                    <Pressable key={v.id} disabled={online} onPress={() => setVehicleId(v.id)}
                      style={[styles.vehicleChip, vehicleId === v.id && styles.vehicleChipOn, online && vehicleId !== v.id && { opacity: 0.4 }]}>
                      <Text style={[styles.vehicleText, vehicleId === v.id && { color: colors.white }]}>
                        {t(`ride.vehicle.${v.type}`)} · {v.brand} {v.model} · {v.plateNumber}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable style={[styles.onlineBtn, { backgroundColor: online ? colors.charcoal : colors.success }]} onPress={toggleOnline} disabled={busy}>
                  {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.onlineText}>{online ? t('ride.driver.goOffline') : t('ride.driver.goOnline')}</Text>}
                </Pressable>
              </>
            )}
            <View style={styles.earningsRow}>
              {[{ label: t('ride.driver.today'), e: today }, { label: t('ride.driver.week'), e: week }].map(({ label, e }) => (
                <View key={label} style={styles.earningsCard}>
                  <Text style={typography.caption}>{label}</Text>
                  <Text style={styles.earningsAmount}>{e ? formatMoney(e.net, e.currency) : '—'}</Text>
                  <Text style={typography.caption}>{e ? t('ride.driver.ridesCount', { count: e.rides }) : ''}</Text>
                </View>
              ))}
            </View>
            {week && <Text style={[typography.caption, { marginTop: 6 }]}>{t('ride.driver.net')} · {t('ride.driver.commission', { percent: week.commissionPercent })}</Text>}
          </>
        )}

        {ride && (
          <>
            <Text style={typography.h2}>{t(`ride.status.${ride.status}`)}</Text>
            {ride.passenger && (
              <View style={styles.passengerRow}>
                <Text style={{ fontSize: 26 }}>🙂</Text>
                <View style={{ flex: 1 }}>
                  <Text style={typography.body}>{ride.passenger.name}</Text>
                  <Text style={typography.caption}>{t('ride.driver.passengerRating', { rating: ride.passenger.rating.toFixed(1) })}</Text>
                </View>
                {!!ride.passenger.phone && (
                  <Pressable style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${ride.passenger!.phone}`)}><Text style={{ fontSize: 18 }}>📞</Text></Pressable>
                )}
              </View>
            )}
            <Text style={styles.tripText}>🟢 {ride.pickup.name || `${ride.pickup.lat.toFixed(4)}, ${ride.pickup.lng.toFixed(4)}`}</Text>
            {!!ride.pickup.note && <Text style={typography.caption}>“{ride.pickup.note}”</Text>}
            <Text style={styles.tripText}>🔴 {ride.dropoff.name || `${ride.dropoff.lat.toFixed(4)}, ${ride.dropoff.lng.toFixed(4)}`}</Text>
            <Text style={[typography.bodyMuted, { marginVertical: 6 }]}>
              {formatMoney(ride.price.total, ride.currency)} · {t('ride.request.payment')}
            </Text>

            {target && (
              <Pressable style={styles.secondaryBtn} onPress={() => openNavigation(target.lat, target.lng)}>
                <Text style={styles.secondaryText}>🧭 {t('ride.driver.navigate')}</Text>
              </Pressable>
            )}

            {ride.status === 'DRIVER_ASSIGNED' && (
              <Pressable style={styles.primaryBtn} onPress={() => act('arrived')} disabled={busy}>
                <Text style={styles.primaryText}>{t('ride.driver.arrived')}</Text>
              </Pressable>
            )}
            {['DRIVER_ASSIGNED', 'DRIVER_ARRIVED'].includes(ride.status) && (
              <>
                <TextInput style={styles.pinInput} placeholder={t('ride.driver.enterPin')} keyboardType="number-pad" maxLength={4} value={pin} onChangeText={setPin} />
                <Pressable style={[styles.primaryBtn, pin.length !== 4 && { opacity: 0.5 }]} onPress={() => act('start')} disabled={busy || pin.length !== 4}>
                  <Text style={styles.primaryText}>{t('ride.driver.start')}</Text>
                </Pressable>
                <Pressable style={styles.cancelLink} onPress={cancelRide}><Text style={{ color: colors.danger, fontWeight: '700' }}>{t('ride.driver.cancelRide')}</Text></Pressable>
              </>
            )}
            {ride.status === 'IN_PROGRESS' && (
              <Pressable style={styles.primaryBtn} onPress={() => act('complete')} disabled={busy}>
                <Text style={styles.primaryText}>{t('ride.driver.complete')}</Text>
                <Text style={styles.primarySub}>{t('ride.driver.cashCollected', { amount: formatMoney(ride.price.total, ride.currency) })}</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      {/* Nouvelle course proposée : accepter / refuser avant la fin du délai */}
      <Modal visible={!!offer} transparent animationType="slide" onRequestClose={() => respond(false)}>
        <View style={styles.modalBackdrop}>
          {offer && (
            <View style={styles.offerCard}>
              <View style={styles.offerHeader}>
                <Text style={typography.h1}>{t('ride.driver.newOffer')}</Text>
                <View style={styles.countdown}><Text style={styles.countdownText}>{secondsLeft}</Text></View>
              </View>
              <Text style={styles.offerEarnings}>{t('ride.driver.earnings', { amount: formatMoney(offer.ride.earningsNet, offer.ride.currency) })}</Text>
              <Text style={typography.bodyMuted}>
                {t('ride.driver.pickupIn', { km: offer.ride.pickupDistanceKm, min: offer.ride.pickupEtaMin ?? Math.max(1, Math.round(offer.ride.pickupDistanceKm * 2.5)) })}
              </Text>
              <Text style={styles.tripText}>🟢 {offer.ride.pickup.name || '—'}</Text>
              <Text style={styles.tripText}>🔴 {offer.ride.dropoff.name || '—'}</Text>
              <Text style={typography.caption}>
                {t('ride.request.tripInfo', { km: offer.ride.distanceKm, min: offer.ride.durationMin })}
                {offer.ride.passengerRating != null ? ` · ${t('ride.driver.passengerRating', { rating: offer.ride.passengerRating })}` : ''}
              </Text>
              <View style={styles.offerActions}>
                <Pressable style={[styles.offerBtn, { backgroundColor: colors.sandDeep }]} onPress={() => respond(false)}>
                  <Text style={[styles.primaryText, { color: colors.charcoal }]}>{t('ride.driver.decline')}</Text>
                </Pressable>
                <Pressable style={[styles.offerBtn, { backgroundColor: colors.success, flex: 2 }]} onPress={() => respond(true)}>
                  <Text style={styles.primaryText}>{t('ride.driver.accept')}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Course terminée : noter le passager */}
      <Modal visible={!!finishedRide} transparent animationType="fade" onRequestClose={() => setFinishedRide(null)}>
        <View style={styles.modalBackdrop}>
          {finishedRide && (
            <View style={styles.offerCard}>
              <Text style={[typography.h1, { textAlign: 'center' }]}>{t('ride.status.COMPLETED')}</Text>
              {finishedRide.earnings && (
                <Text style={[styles.offerEarnings, { textAlign: 'center' }]}>
                  {t('ride.driver.earnings', { amount: formatMoney(finishedRide.earnings.net, finishedRide.currency) })}
                </Text>
              )}
              <Text style={[typography.body, { textAlign: 'center', marginVertical: 8 }]}>{t('ride.tracking.rateDriverTitle')}</Text>
              <StarRating value={passengerRating} onChange={setPassengerRating} />
              <Pressable style={[styles.primaryBtn, { marginTop: 14 }]} onPress={passengerRating ? ratePassenger : () => setFinishedRide(null)}>
                <Text style={styles.primaryText}>{passengerRating ? t('ride.tracking.sendRating') : t('ride.tracking.done')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand },
  map: { height: '40%' },
  header: { position: 'absolute', top: 48, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, padding: 10, gap: 8, elevation: 3 },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  headerText: { fontWeight: '800', fontSize: 16, color: colors.charcoal },
  sheet: { flex: 1, backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, marginTop: -16 },
  warning: { backgroundColor: '#FDF3D7', color: colors.charcoal, padding: 12, borderRadius: radius.sm },
  vehicles: { gap: 6, marginVertical: 8 },
  vehicleChip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 10 },
  vehicleChipOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  vehicleText: { color: colors.charcoal, fontWeight: '600' },
  onlineBtn: { borderRadius: radius.md, paddingVertical: 15, alignItems: 'center', marginTop: 6 },
  onlineText: { color: colors.white, fontWeight: '800', fontSize: 16 },
  earningsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  earningsCard: { flex: 1, backgroundColor: colors.sand, borderRadius: radius.md, padding: 12 },
  earningsAmount: { fontSize: 18, fontWeight: '800', color: colors.charcoal, marginVertical: 2 },
  passengerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lagoon, alignItems: 'center', justifyContent: 'center' },
  tripText: { fontSize: 15, color: colors.charcoal, marginTop: 4 },
  primaryBtn: { backgroundColor: colors.ocean, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  primaryText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  primarySub: { color: '#D7EFEC', fontSize: 12, marginTop: 2 },
  secondaryBtn: { borderWidth: 1, borderColor: colors.ocean, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  secondaryText: { color: colors.ocean, fontWeight: '700' },
  pinInput: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12, fontSize: 22, letterSpacing: 8, textAlign: 'center', marginTop: 12 },
  cancelLink: { alignItems: 'center', paddingVertical: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  offerCard: { backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, paddingBottom: 34, gap: 4 },
  offerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countdown: { width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  countdownText: { fontSize: 18, fontWeight: '900', color: colors.coral },
  offerEarnings: { fontSize: 22, fontWeight: '900', color: colors.success, marginVertical: 4 },
  offerActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  offerBtn: { flex: 1, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center' },
});
