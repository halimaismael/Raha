import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Linking, Share, Alert, ActivityIndicator, TextInput, ScrollView,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { MAP_PROVIDER } from '../../constants/map';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { ridesApi, Ride, shareUrl, apiError, RIDE_ACTIVE_STATUSES } from '../../services/rides';
import { getRideSocket } from '../../services/rideSocket';
import SosButton from '../../components/SosButton';
import StarRating from '../../components/StarRating';

// Suivi d'une course à la demande, côté passager : recherche du chauffeur,
// position du chauffeur en direct, code de prise en charge, appel, partage
// du trajet, SOS, puis note et reçu une fois la course terminée.

const TAGS = ['PONCTUEL', 'PROPRE', 'SYMPA', 'CONDUITE', 'POLI'];

function etaMinutes(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.3;
  return Math.max(1, Math.round((km / 28) * 60));
}

export default function RideTrackingScreen({ route, navigation }: any) {
  const { rideId } = route.params;
  const { t } = useTranslation();
  const { formatMoney } = useCountry();
  const mapRef = useRef<MapView>(null);
  const [ride, setRide] = useState<Ride | null>(null);
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [sendingRating, setSendingRating] = useState(false);

  const load = useCallback(() => ridesApi.get(rideId).then(setRide).catch(() => {}), [rideId]);

  useEffect(() => {
    load();
    // Dernière position connue du chauffeur (écran rouvert en cours de route)
    ridesApi.locations(rideId).then((pts) => {
      const last = pts[pts.length - 1];
      if (last) setDriverPos((cur) => cur || { lat: last.lat, lng: last.lng });
    }).catch(() => {});
    let socketRef: any = null;
    const onUpdate = (r: Ride) => { if (r.id === rideId) setRide(r); };
    const onLocation = (p: { rideId: string; lat: number; lng: number }) => {
      if (p.rideId === rideId) setDriverPos({ lat: p.lat, lng: p.lng });
    };
    const onConnect = () => { socketRef?.emit('ride:join', { rideId }); load(); };
    getRideSocket().then((s) => {
      socketRef = s;
      s.on('ride:updated', onUpdate);
      s.on('ride:driver_location', onLocation);
      s.on('connect', onConnect);
      if (s.connected) s.emit('ride:join', { rideId });
    });
    // Filet de sécurité si le temps réel est coupé
    const poll = setInterval(load, 15000);
    return () => {
      clearInterval(poll);
      if (socketRef) {
        socketRef.emit('ride:leave', { rideId });
        socketRef.off('ride:updated', onUpdate);
        socketRef.off('ride:driver_location', onLocation);
        socketRef.off('connect', onConnect);
      }
    };
  }, [rideId]);

  // Cadre la carte sur le chauffeur et le point utile
  useEffect(() => {
    if (!ride) return;
    const target = ride.status === 'IN_PROGRESS' ? ride.dropoff : ride.pickup;
    const points = [{ latitude: target.lat, longitude: target.lng }];
    if (driverPos) points.push({ latitude: driverPos.lat, longitude: driverPos.lng });
    else points.push({ latitude: ride.pickup.lat, longitude: ride.pickup.lng }, { latitude: ride.dropoff.lat, longitude: ride.dropoff.lng });
    mapRef.current?.fitToCoordinates(points, { edgePadding: { top: 120, right: 60, bottom: 360, left: 60 }, animated: true });
  }, [ride?.status, !!driverPos]);

  if (!ride) {
    return <View style={styles.center}><ActivityIndicator color={colors.ocean} size="large" /></View>;
  }

  const active = RIDE_ACTIVE_STATUSES.includes(ride.status);
  const driver = ride.driver;
  const vehicleLabel = ride.vehicle ? `${ride.vehicle.brand} ${ride.vehicle.model} · ${ride.vehicle.plateNumber}` : t(`ride.vehicle.${ride.vehicleType}`);
  const etaTarget = ride.status === 'IN_PROGRESS' ? ride.dropoff : ride.pickup;
  const eta = driverPos && ['DRIVER_ASSIGNED', 'IN_PROGRESS'].includes(ride.status) ? etaMinutes(driverPos, etaTarget) : null;
  const price = ride.price.final ?? ride.price.total;

  function confirmCancel() {
    const withFee = !!ride?.acceptedAt;
    Alert.alert(t('ride.tracking.cancelTitle'), withFee ? t('ride.tracking.cancelFeeWarning') : undefined, [
      { text: t('ride.tracking.keep'), style: 'cancel' },
      {
        text: t('ride.tracking.cancelConfirm'), style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try { setRide(await ridesApi.cancel(ride!.id)); } catch (err) { Alert.alert('', apiError(err, t('ride.errors.generic'))); }
          setCancelling(false);
        },
      },
    ]);
  }

  async function shareTrip() {
    if (!ride?.shareToken) return;
    await Share.share({ message: t('ride.tracking.shareMessage', { vehicle: vehicleLabel, url: shareUrl(ride.shareToken) }) });
  }

  async function sendRating() {
    if (!rating) return;
    setSendingRating(true);
    try {
      setRide(await ridesApi.rate(ride!.id, { rating, comment: comment.trim() || undefined, tags }));
    } catch (err) {
      Alert.alert('', apiError(err, t('ride.errors.generic')));
    }
    setSendingRating(false);
  }

  return (
    <View style={styles.container}>
      <MapView ref={mapRef} style={StyleSheet.absoluteFillObject} provider={MAP_PROVIDER}
        initialRegion={{ latitude: ride.pickup.lat, longitude: ride.pickup.lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }}>
        <Marker coordinate={{ latitude: ride.pickup.lat, longitude: ride.pickup.lng }} pinColor={colors.lagoon} title={t('ride.request.pickup')} />
        <Marker coordinate={{ latitude: ride.dropoff.lat, longitude: ride.dropoff.lng }} pinColor={colors.coral} title={t('ride.request.dropoff')} />
        <Polyline
          coordinates={[{ latitude: ride.pickup.lat, longitude: ride.pickup.lng }, { latitude: ride.dropoff.lat, longitude: ride.dropoff.lng }]}
          strokeColor={colors.ocean} strokeWidth={3} lineDashPattern={[8, 6]}
        />
        {driverPos && active && (
          <Marker coordinate={{ latitude: driverPos.lat, longitude: driverPos.lng }} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.carMarker}><Text style={{ fontSize: 18 }}>🚕</Text></View>
          </Marker>
        )}
      </MapView>

      <View style={styles.topBar}>
        <Pressable style={styles.roundBtn} onPress={() => navigation.goBack()}><Text style={styles.roundBtnText}>‹</Text></Pressable>
        <View style={styles.statusPill}>
          <Text style={styles.statusText}>{t(`ride.status.${ride.status}`)}</Text>
          {eta != null && <Text style={styles.etaText}>{t('ride.tracking.eta', { min: eta })}</Text>}
        </View>
        {active && <SosButton rideId={ride.id} />}
      </View>

      <ScrollView style={styles.sheet} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
        {ride.status === 'SEARCHING' && (
          <View style={styles.searching}>
            <ActivityIndicator color={colors.ocean} />
            <Text style={[typography.bodyMuted, { flex: 1 }]}>{t('ride.tracking.searchingHint')}</Text>
          </View>
        )}

        {driver && (
          <View style={styles.driverRow}>
            <View style={styles.avatar}><Text style={{ fontSize: 24 }}>👤</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={typography.h2}>{driver.name}  <Text style={styles.rating}>★ {driver.rating.toFixed(1)}</Text></Text>
              <Text style={typography.bodyMuted}>{vehicleLabel}</Text>
              {!!driver.agencyName && <Text style={typography.caption}>{driver.agencyName}</Text>}
            </View>
            {!!driver.phone && active && (
              <Pressable style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${driver.phone}`)}>
                <Text style={{ fontSize: 18 }}>📞</Text>
              </Pressable>
            )}
          </View>
        )}

        {!!ride.pickupPin && ['DRIVER_ASSIGNED', 'DRIVER_ARRIVED'].includes(ride.status) && (
          <View style={styles.pinBox}>
            <Text style={typography.caption}>{t('ride.tracking.pin')}</Text>
            <Text style={styles.pin}>{ride.pickupPin}</Text>
            <Text style={typography.caption}>{t('ride.tracking.pinHint')}</Text>
          </View>
        )}

        <View style={styles.tripRow}>
          <Text style={styles.tripText} numberOfLines={1}>🟢 {ride.pickup.name || t('ride.request.pickup')}</Text>
          <Text style={styles.tripText} numberOfLines={1}>🔴 {ride.dropoff.name || t('ride.request.dropoff')}</Text>
        </View>
        <View style={styles.priceRow}>
          <Text style={typography.bodyMuted}>{t('ride.tracking.price')} · {ride.reference}</Text>
          <Text style={styles.price}>{formatMoney(price, ride.currency)}</Text>
        </View>

        {active && (
          <View style={styles.actions}>
            {!!ride.shareToken && ride.status !== 'SEARCHING' && (
              <Pressable style={styles.actionBtn} onPress={shareTrip}><Text style={styles.actionText}>📤 {t('ride.tracking.share')}</Text></Pressable>
            )}
            {ride.status !== 'IN_PROGRESS' && (
              <Pressable style={[styles.actionBtn, styles.cancelBtn]} onPress={confirmCancel} disabled={cancelling}>
                <Text style={[styles.actionText, { color: colors.danger }]}>{t('ride.tracking.cancel')}</Text>
              </Pressable>
            )}
          </View>
        )}

        {ride.status === 'NO_DRIVER' && (
          <Pressable style={styles.primaryBtn} onPress={() => navigation.replace('RideRequest')}>
            <Text style={styles.primaryText}>{t('ride.tracking.retry')}</Text>
          </Pressable>
        )}
        {ride.status === 'CANCELLED' && (
          <Pressable style={styles.primaryBtn} onPress={() => navigation.replace('RideRequest')}>
            <Text style={styles.primaryText}>{t('ride.tracking.newRide')}</Text>
          </Pressable>
        )}

        {ride.status === 'COMPLETED' && (
          <View style={{ marginTop: 8 }}>
            {!ride.myRating ? (
              <>
                <Text style={[typography.h2, { textAlign: 'center', marginBottom: 8 }]}>{t('ride.tracking.rateTitle')}</Text>
                <StarRating value={rating} onChange={setRating} />
                <View style={styles.tags}>
                  {TAGS.map((tag) => {
                    const on = tags.includes(tag);
                    return (
                      <Pressable key={tag} style={[styles.tag, on && styles.tagOn]} onPress={() => setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])}>
                        <Text style={[styles.tagText, on && { color: colors.white }]}>{t(`ride.tags.${tag}`)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput style={styles.input} placeholder={t('ride.tracking.commentPlaceholder')} value={comment} onChangeText={setComment} maxLength={500} />
                <Pressable style={[styles.primaryBtn, !rating && { opacity: 0.5 }]} onPress={sendRating} disabled={!rating || sendingRating}>
                  {sendingRating ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>{t('ride.tracking.sendRating')}</Text>}
                </Pressable>
              </>
            ) : (
              <Text style={[typography.body, { textAlign: 'center' }]}>{t('ride.tracking.thanks')} {'★'.repeat(ride.myRating.rating)}</Text>
            )}
            <Pressable style={styles.secondaryBtn} onPress={() => navigation.navigate('RideReceipt', { rideId: ride.id })}>
              <Text style={styles.secondaryText}>🧾 {t('ride.tracking.receipt')}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand },
  topBar: { position: 'absolute', top: 48, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  roundBtnText: { fontSize: 26, color: colors.charcoal, marginTop: -3 },
  statusPill: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, elevation: 3 },
  statusText: { fontWeight: '800', color: colors.ocean },
  etaText: { fontSize: 12, color: colors.slate },
  carMarker: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.coral },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '58%', backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, elevation: 8 },
  searching: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.sandDeep, alignItems: 'center', justifyContent: 'center' },
  rating: { fontSize: 14, color: colors.ylang },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lagoon, alignItems: 'center', justifyContent: 'center' },
  pinBox: { alignItems: 'center', backgroundColor: '#EEF7F6', borderRadius: radius.md, padding: 12, marginBottom: 12 },
  pin: { fontSize: 32, fontWeight: '900', letterSpacing: 8, color: colors.ocean, marginVertical: 2 },
  tripRow: { gap: 4, marginBottom: 8 },
  tripText: { fontSize: 14, color: colors.charcoal },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  price: { fontSize: 18, fontWeight: '800', color: colors.charcoal },
  actions: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  cancelBtn: { borderColor: '#F3C4C4' },
  actionText: { fontWeight: '700', color: colors.charcoal },
  primaryBtn: { backgroundColor: colors.ocean, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  primaryText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  secondaryBtn: { borderWidth: 1, borderColor: colors.ocean, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  secondaryText: { color: colors.ocean, fontWeight: '700' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginVertical: 10 },
  tag: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  tagOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  tagText: { fontSize: 12, color: colors.slate },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
