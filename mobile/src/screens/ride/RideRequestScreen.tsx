import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, TextInput, ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import MapView, { Marker, Polyline, Region } from 'react-native-maps';
import { MAP_PROVIDER } from '../../constants/map';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { ridesApi, RideEstimate, RidePoint, RideVehicleType, apiError } from '../../services/rides';

// Commander une course à la demande (type Uber/Bolt) :
//  1. départ = position GPS (modifiable), arrivée = repère au centre de la carte
//     (recherche d'adresse par le géocodeur du téléphone, sans coût Google) ;
//  2. le prix de chaque type de véhicule est affiché AVANT de commander ;
//  3. code promo facultatif, paiement à bord.

const VEHICLE_ICONS: Record<RideVehicleType, string> = { TAXI: '🚕', VOITURE: '🚗', CAMION: '🚚' };

async function placeName(lat: number, lng: number): Promise<string | null> {
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!p) return null;
    return [p.name || p.street, p.city || p.district || p.subregion].filter(Boolean).join(', ') || null;
  } catch {
    return null;
  }
}

export default function RideRequestScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { country, formatMoney } = useCountry();
  const mapRef = useRef<MapView>(null);
  const center = useRef<Region>(country.map);

  const [pickup, setPickup] = useState<RidePoint | null>(null);
  const [dropoff, setDropoff] = useState<RidePoint | null>(null);
  const [editing, setEditing] = useState<'pickup' | 'dropoff'>('dropoff');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [estimate, setEstimate] = useState<RideEstimate | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [selected, setSelected] = useState<RideVehicleType>('TAXI');
  const [promoInput, setPromoInput] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [note, setNote] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  // Course déjà en cours : on va directement au suivi
  useFocusEffect(useCallback(() => {
    ridesApi.active().then((ride) => {
      if (ride) navigation.replace('RideTracking', { rideId: ride.id });
    }).catch(() => {});
    ridesApi.options().then((o) => setUnavailable(!o.enabled)).catch(() => {});
  }, [navigation]));

  // Départ par défaut : position actuelle
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setEditing('pickup');
        return;
      }
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPickup({ ...point, name: (await placeName(point.lat, point.lng)) || t('ride.request.myPosition') });
        mapRef.current?.animateToRegion({ latitude: point.lat, longitude: point.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 500);
      } catch {
        setEditing('pickup');
      }
    })();
  }, []);

  // Estimation dès que départ et arrivée sont connus
  useEffect(() => {
    if (!pickup || !dropoff) {
      setEstimate(null);
      return;
    }
    let cancelled = false;
    setEstimating(true);
    ridesApi.estimate({ pickup, dropoff, promoCode: promoCode || undefined })
      .then((data) => {
        if (cancelled) return;
        setEstimate(data);
        if (!data.options.some((o) => o.vehicleType === selected) && data.options[0]) setSelected(data.options[0].vehicleType);
      })
      .catch((err) => {
        if (!cancelled) Alert.alert(t('ride.request.title'), apiError(err, t('ride.errors.generic')));
      })
      .finally(() => !cancelled && setEstimating(false));
    return () => { cancelled = true; };
  }, [pickup, dropoff, promoCode]);

  async function placeAtCenter() {
    const { latitude, longitude } = center.current;
    const name = await placeName(latitude, longitude);
    const point = { lat: latitude, lng: longitude, name };
    if (editing === 'pickup') {
      setPickup(point);
      if (!dropoff) setEditing('dropoff');
    } else {
      setDropoff(point);
    }
  }

  async function searchAddress() {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const results = await Location.geocodeAsync(`${query.trim()}, ${country.name}`);
      if (!results.length) {
        Alert.alert(t('ride.request.title'), t('ride.request.noResult'));
        return;
      }
      const r = results[0];
      mapRef.current?.animateToRegion({ latitude: r.latitude, longitude: r.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
    } catch {
      Alert.alert(t('ride.request.title'), t('ride.request.noResult'));
    } finally {
      setSearching(false);
    }
  }

  function goToCity(lat: number, lng: number) {
    mapRef.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }, 500);
  }

  async function order() {
    const option = estimate?.options.find((o) => o.vehicleType === selected);
    if (!pickup || !dropoff || !option) return;
    setOrdering(true);
    try {
      const ride = await ridesApi.request({
        pickup, dropoff, vehicleType: selected, quoteToken: option.quoteToken,
        promoCode: promoCode || undefined, pickupNote: note.trim() || undefined,
      });
      navigation.replace('RideTracking', { rideId: ride.id });
    } catch (err: any) {
      const existing = err?.response?.data?.rideId;
      if (existing) navigation.replace('RideTracking', { rideId: existing });
      else Alert.alert(t('ride.request.title'), apiError(err, t('ride.errors.generic')));
    } finally {
      setOrdering(false);
    }
  }

  const option = estimate?.options.find((o) => o.vehicleType === selected);
  const editingLabel = editing === 'pickup' ? t('ride.request.setPickupHere') : t('ride.request.setDropoffHere');

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFillObject}
          provider={MAP_PROVIDER}
          initialRegion={country.map}
          onRegionChangeComplete={(r) => { center.current = r; }}
          showsUserLocation
        >
          {pickup && <Marker coordinate={{ latitude: pickup.lat, longitude: pickup.lng }} pinColor={colors.lagoon} title={t('ride.request.pickup')} />}
          {dropoff && <Marker coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }} pinColor={colors.coral} title={t('ride.request.dropoff')} />}
          {pickup && dropoff && (
            <Polyline
              coordinates={[{ latitude: pickup.lat, longitude: pickup.lng }, { latitude: dropoff.lat, longitude: dropoff.lng }]}
              strokeColor={colors.ocean} strokeWidth={3} lineDashPattern={[8, 6]}
            />
          )}
          {(option?.driverPositions || []).map((p, i) => (
            <Marker key={`d${i}`} coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }}>
              <Text style={{ fontSize: 18 }}>{VEHICLE_ICONS[selected]}</Text>
            </Marker>
          ))}
        </MapView>
        {/* Repère central : on déplace la carte pour placer le point */}
        <View pointerEvents="none" style={styles.centerPin}>
          <Text style={{ fontSize: 34, color: editing === 'pickup' ? colors.lagoon : colors.coral }}>📍</Text>
        </View>
        <View style={styles.topBar}>
          <Pressable style={styles.roundBtn} onPress={() => navigation.goBack()}><Text style={styles.roundBtnText}>‹</Text></Pressable>
          <Text style={styles.topTitle}>{t('ride.request.title')}</Text>
          <Pressable style={styles.historyBtn} onPress={() => navigation.navigate('MyRides')}>
            <Text style={styles.historyText}>{t('ride.request.history')}</Text>
          </Pressable>
        </View>
        <Pressable style={styles.placeBtn} onPress={placeAtCenter}>
          <Text style={styles.placeBtnText}>{editingLabel}</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.sheet} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {unavailable && <Text style={styles.warning}>{t('ride.request.unavailable')}</Text>}

        <Pressable style={[styles.pointRow, editing === 'pickup' && styles.pointRowActive]} onPress={() => setEditing('pickup')}>
          <View style={[styles.dot, { backgroundColor: colors.lagoon }]} />
          <View style={{ flex: 1 }}>
            <Text style={typography.caption}>{t('ride.request.pickup')}</Text>
            <Text style={styles.pointText} numberOfLines={1}>{pickup?.name || t('ride.request.moveMapHint')}</Text>
          </View>
        </Pressable>
        <Pressable style={[styles.pointRow, editing === 'dropoff' && styles.pointRowActive]} onPress={() => setEditing('dropoff')}>
          <View style={[styles.dot, { backgroundColor: colors.coral }]} />
          <View style={{ flex: 1 }}>
            <Text style={typography.caption}>{t('ride.request.dropoff')}</Text>
            <Text style={styles.pointText} numberOfLines={1}>{dropoff?.name || (dropoff ? `${dropoff.lat.toFixed(4)}, ${dropoff.lng.toFixed(4)}` : t('ride.request.moveMapHint'))}</Text>
          </View>
        </Pressable>

        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            placeholder={t('ride.request.searchPlaceholder')}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={searchAddress}
            returnKeyType="search"
          />
          <Pressable style={styles.smallBtn} onPress={searchAddress} disabled={searching}>
            {searching ? <ActivityIndicator color={colors.white} /> : <Text style={styles.smallBtnText}>{t('ride.request.search')}</Text>}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {country.cities.map((c) => (
            <Pressable key={c.id} style={styles.chip} onPress={() => goToCity(c.lat, c.lng)}>
              <Text style={styles.chipText}>{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {!pickup || !dropoff ? (
          <Text style={styles.hint}>{t('ride.request.choosePoints')}</Text>
        ) : estimating && !estimate ? (
          <View style={styles.loading}><ActivityIndicator color={colors.ocean} /><Text style={styles.hint}>{t('ride.request.estimating')}</Text></View>
        ) : estimate ? (
          <>
            <Text style={styles.tripInfo}>{t('ride.request.tripInfo', { km: estimate.distanceKm, min: estimate.durationMin })}</Text>
            {estimate.options.map((o) => (
              <Pressable key={o.vehicleType} style={[styles.option, selected === o.vehicleType && styles.optionActive]} onPress={() => setSelected(o.vehicleType)}>
                <Text style={styles.optionIcon}>{VEHICLE_ICONS[o.vehicleType]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={typography.h2}>{t(`ride.vehicle.${o.vehicleType}`)}</Text>
                  <Text style={typography.caption}>
                    {o.driversNearby > 0
                      ? `${t('ride.request.driversNearby', { count: o.driversNearby })}${o.pickupEtaMin ? ` · ${t('ride.request.pickupEta', { min: o.pickupEtaMin })}` : ''}`
                      : t('ride.request.noDriverNearby')}
                  </Text>
                  {o.surgeX100 > 100 && <Text style={styles.surge}>{t('ride.request.surge', { value: (o.surgeX100 / 100).toFixed(1) })}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.price}>{formatMoney(o.total, o.currency)}</Text>
                  {o.discount > 0 && <Text style={styles.oldPrice}>{formatMoney(o.subtotal, o.currency)}</Text>}
                </View>
              </Pressable>
            ))}

            <View style={styles.searchRow}>
              <TextInput
                style={styles.input}
                placeholder={t('ride.request.promoPlaceholder')}
                autoCapitalize="characters"
                value={promoInput}
                onChangeText={setPromoInput}
              />
              <Pressable style={styles.smallBtn} onPress={() => setPromoCode(promoInput.trim())}>
                <Text style={styles.smallBtnText}>{t('ride.request.apply')}</Text>
              </Pressable>
            </View>
            {estimate.promo && (
              <Text style={[styles.promoMsg, { color: estimate.promo.valid ? colors.success : colors.danger }]}>
                {estimate.promo.valid && option
                  ? t('ride.request.promoOk', { amount: formatMoney(option.discount, option.currency) })
                  : estimate.promo.message}
              </Text>
            )}

            <TextInput
              style={[styles.input, { marginBottom: 8 }]}
              placeholder={t('ride.request.note')}
              value={note}
              onChangeText={setNote}
              maxLength={300}
            />
            <Text style={styles.hint}>💵 {t('ride.request.payment')}</Text>
            {option && option.freeCancellationMinutes > 0 && (
              <Text style={styles.hint}>{t('ride.request.cancellationInfo', { min: option.freeCancellationMinutes })}</Text>
            )}

            <Pressable style={[styles.orderBtn, (ordering || !option || unavailable) && { opacity: 0.6 }]} onPress={order} disabled={ordering || !option || unavailable}>
              {ordering ? <ActivityIndicator color={colors.white} /> : (
                <Text style={styles.orderText}>
                  {t('ride.request.order', { vehicle: t(`ride.vehicle.${selected}`), price: option ? formatMoney(option.total, option.currency) : '' })}
                </Text>
              )}
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  mapWrap: { height: '42%' },
  centerPin: { position: 'absolute', top: '50%', left: '50%', marginLeft: -17, marginTop: -40 },
  topBar: { position: 'absolute', top: 48, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  roundBtnText: { fontSize: 26, color: colors.charcoal, marginTop: -3 },
  topTitle: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.charcoal, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, overflow: 'hidden' },
  historyBtn: { backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.md, elevation: 3 },
  historyText: { fontWeight: '700', color: colors.ocean, fontSize: 13 },
  placeBtn: { position: 'absolute', bottom: 12, alignSelf: 'center', backgroundColor: colors.charcoal, paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill },
  placeBtnText: { color: colors.white, fontWeight: '700' },
  sheet: { flex: 1, backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, marginTop: -16, paddingHorizontal: 16, paddingTop: 14 },
  warning: { backgroundColor: '#FDECEC', color: colors.danger, padding: 10, borderRadius: radius.sm, marginBottom: 10 },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, marginBottom: 8 },
  pointRowActive: { borderColor: colors.ocean, backgroundColor: '#EEF7F6' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  pointText: { fontSize: 15, fontWeight: '600', color: colors.charcoal },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: colors.white },
  smallBtn: { backgroundColor: colors.ocean, borderRadius: radius.md, paddingHorizontal: 14, justifyContent: 'center' },
  smallBtnText: { color: colors.white, fontWeight: '700' },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, marginRight: 6 },
  chipText: { color: colors.slate, fontSize: 13 },
  hint: { ...typography.bodyMuted, marginVertical: 4 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  tripInfo: { ...typography.caption, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, marginBottom: 8 },
  optionActive: { borderColor: colors.ocean, borderWidth: 2, backgroundColor: '#EEF7F6' },
  optionIcon: { fontSize: 30 },
  surge: { fontSize: 12, fontWeight: '700', color: colors.coral, marginTop: 2 },
  price: { fontSize: 17, fontWeight: '800', color: colors.charcoal },
  oldPrice: { fontSize: 12, color: colors.slate, textDecorationLine: 'line-through' },
  promoMsg: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  orderBtn: { backgroundColor: colors.coral, borderRadius: radius.md, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  orderText: { color: colors.white, fontSize: 16, fontWeight: '800' },
});
