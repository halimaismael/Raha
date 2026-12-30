import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import OsmMap, { MapMarker } from '../../components/OsmMap';
import { ridesApi, RideProposals, RideProposalDriver, apiError } from '../../services/rides';

// Liste des chauffeurs proches avec leur prix (calculé au kilomètre et à la
// minute, comme Uber/Bolt). La passagère choisit son chauffeur ; il reçoit
// la demande et doit l'accepter.

type Sort = 'nearest' | 'cheapest' | 'best';
const TYPE_LABEL: Record<string, string> = { TAXI: 'taxi', VOITURE: 'car', CAMION: 'truck' };

function initials(name: string) {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}

export default function RideProposalsScreen({ route, navigation }: any) {
  const { pickup, dropoff, passengers, needs, scheduledAt } = route.params;
  const { t, i18n } = useTranslation();
  const { formatMoney } = useCountry();

  const [data, setData] = useState<RideProposals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<Sort>('nearest');
  const [selected, setSelected] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await ridesApi.proposals({ pickup, dropoff, passengers, elles: !!needs?.elles });
      setData(res);
      setError('');
      // On garde le choix s'il est toujours disponible, sinon le plus proche
      if (!selectedRef.current || !res.drivers.some((d) => d.key === selectedRef.current)) {
        setSelected(res.drivers[0]?.key || null);
      }
    } catch (err) {
      if (!silent) setError(apiError(err, t('maya.book.error')));
    }
    setLoading(false);
  }, [pickup, dropoff, passengers, t]);

  useEffect(() => {
    load();
    const id = setInterval(() => load(true), 15000); // les voitures bougent : liste vivante
    return () => clearInterval(id);
  }, [load]);

  const drivers = useMemo(() => {
    const list = [...(data?.drivers || [])];
    if (sort === 'cheapest') list.sort((a, b) => a.total - b.total || a.distanceKm - b.distanceKm);
    else if (sort === 'best') list.sort((a, b) => b.rating - a.rating || a.distanceKm - b.distanceKm);
    else list.sort((a, b) => a.distanceKm - b.distanceKm);
    return list;
  }, [data, sort]);

  const chosen: RideProposalDriver | undefined = drivers.find((d) => d.key === selected);
  const option = chosen && data ? data.options.find((o) => o.vehicleType === chosen.vehicle.type) : undefined;

  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = [
      { id: 'pickup', kind: 'pickup', lat: pickup.lat, lng: pickup.lng },
      { id: 'dropoff', kind: 'dropoff', lat: dropoff.lat, lng: dropoff.lng },
    ];
    (data?.drivers || []).forEach((d) => m.push({ id: d.key, kind: 'car', lat: d.position.lat, lng: d.position.lng, selected: d.key === selected }));
    return m;
  }, [data, selected, pickup, dropoff]);

  const mapView = useMemo(() => ({
    key: `fit-${data ? data.drivers.length : 0}-${pickup.lat}`,
    fit: [pickup, dropoff, ...(data?.drivers.slice(0, 5).map((d) => d.position) || [])],
    padding: { top: 90, bottom: 30, left: 40, right: 40 },
  }), [data?.drivers.length, pickup.lat, dropoff.lat]);

  async function confirm() {
    if (!chosen) return;
    setOrdering(true);
    try {
      const ride = await ridesApi.request({
        pickup, dropoff, vehicleType: chosen.vehicle.type, quoteToken: chosen.quoteToken, driverKey: chosen.key,
        passengers, needs: needs && Object.keys(needs).length ? needs : null, scheduledAt,
        pickupNote: needs?.note || undefined,
      });
      // Trajet programmé plus tard : on l'affiche dans le calendrier
      const later = scheduledAt && new Date(scheduledAt).getTime() - Date.now() > 20 * 60000;
      if (later) navigation.replace('RideCalendar', { focus: scheduledAt, booked: ride.id });
      else navigation.replace('RideTracking', { rideId: ride.id });
    } catch (err: any) {
      const existing = err?.response?.data?.rideId;
      if (existing) navigation.replace('RideTracking', { rideId: existing });
      else Alert.alert(t('maya.book.title'), apiError(err, t('maya.book.error')));
    }
    setOrdering(false);
  }

  const count = data?.drivers.length || 0;

  return (
    <View style={styles.container}>
      <View style={styles.mapWrap}>
        <OsmMap
          style={StyleSheet.absoluteFillObject}
          markers={markers}
          path={data?.routePath || [pickup, dropoff]}
          view={mapView}
          onMarkerPress={(id) => { if (id !== 'pickup' && id !== 'dropoff') setSelected(id); }}
        />
        <Pressable style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.charcoal} />
        </Pressable>
        {!!data && (
          <View style={styles.tripPill}>
            <Text style={styles.tripText}>{t('maya.book.tripInfo', { km: String(data.distanceKm).replace('.', ','), min: data.durationMin })}</Text>
          </View>
        )}
      </View>

      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('maya.book.proposalsTitle')}</Text>
            {!loading && !error && count > 0 && <Text style={styles.sub}>{t(count === 1 ? 'maya.book.driversCount_one' : 'maya.book.driversCount_other', { count })}</Text>}
          </View>
          <Pressable style={styles.refresh} onPress={() => load()}>
            <Ionicons name="refresh" size={20} color={colors.ocean} />
          </Pressable>
        </View>
        {!!scheduledAt && (
          <Text style={styles.scheduled}>🗓 {t('maya.book.scheduledFor', { date: new Date(scheduledAt).toLocaleString(i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</Text>
        )}

        {loading ? (
          <View style={styles.center}><ActivityIndicator color={colors.ocean} size="large" /></View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.empty}>{error}</Text>
            <Pressable style={styles.retry} onPress={() => load()}><Text style={styles.retryText}>{t('maya.book.refresh')}</Text></Pressable>
          </View>
        ) : count === 0 ? (
          <View style={styles.center}>
            <Text style={{ fontSize: 40 }}>🚕</Text>
            <Text style={styles.empty}>{t('maya.book.noDrivers')}</Text>
            <Pressable style={styles.retry} onPress={() => load()}><Text style={styles.retryText}>{t('maya.book.refresh')}</Text></Pressable>
          </View>
        ) : (
          <>
            <View style={styles.sorts}>
              {([['nearest', 'sortNearest'], ['cheapest', 'sortCheapest'], ['best', 'sortBest']] as const).map(([k, label]) => (
                <Pressable key={k} style={[styles.sort, sort === k && styles.sortOn]} onPress={() => setSort(k)}>
                  <Text style={[styles.sortText, sort === k && { color: '#fff' }]} numberOfLines={1}>{t(`maya.book.${label}`)}</Text>
                </Pressable>
              ))}
            </View>

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              {drivers.map((d) => {
                const on = d.key === selected;
                return (
                  <Pressable key={d.key} style={[styles.card, on && styles.cardOn]} onPress={() => setSelected(d.key)}>
                    <View style={styles.avatar}><Text style={styles.avatarText}>{initials(d.name)}</Text></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.name} numberOfLines={1}>{d.name} <Text style={styles.rating}>★ {d.rating.toFixed(1).replace('.', ',')}</Text></Text>
                      <Text style={styles.car} numberOfLines={1}>{d.vehicle.brand} {d.vehicle.model}{d.vehicle.color ? ` · ${d.vehicle.color}` : ''}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {d.vehicle.plateNumber} · {t(`maya.book.${TYPE_LABEL[d.vehicle.type] || 'car'}`)}
                      </Text>
                      <Text style={styles.eta} numberOfLines={1}>
                        {t('maya.book.eta', { min: d.etaMin })} · {t('maya.book.away', { km: String(d.distanceKm).replace('.', ',') })}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.price}>{formatMoney(d.total, d.currency)}</Text>
                      {d.surgeX100 > 100 && <Text style={styles.surge}>x{(d.surgeX100 / 100).toFixed(1).replace('.', ',')}</Text>}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            {!!option && data && (
              <View>
                <Pressable style={styles.detailToggle} onPress={() => setShowDetail((v) => !v)}>
                  <Text style={styles.detailToggleText}>{t('maya.book.priceDetail')}</Text>
                  <Ionicons name={showDetail ? 'chevron-down' : 'chevron-up'} size={16} color={colors.ocean} />
                </Pressable>
                {showDetail && (
                  <View style={styles.detail}>
                    <DetailLine label={t('maya.book.baseFare')} value={formatMoney(option.baseFare, data.currency)} />
                    <DetailLine label={t('maya.book.distanceFare', { km: String(data.distanceKm).replace('.', ',') })} value={formatMoney(option.distanceFare, data.currency)} />
                    <DetailLine label={t('maya.book.timeFare', { min: data.durationMin })} value={formatMoney(option.timeFare, data.currency)} />
                    {option.bookingFee > 0 && <DetailLine label={t('maya.book.bookingFee')} value={formatMoney(option.bookingFee, data.currency)} />}
                    {option.surgeX100 > 100 && <DetailLine label={t('maya.book.surge', { value: (option.surgeX100 / 100).toFixed(1).replace('.', ',') })} value="" />}
                    <DetailLine label={t('maya.book.total')} value={formatMoney(option.total, data.currency)} bold />
                  </View>
                )}
              </View>
            )}

            <Pressable style={[styles.cta, (!chosen || ordering) && { opacity: 0.6 }]} onPress={confirm} disabled={!chosen || ordering}>
              {ordering ? <ActivityIndicator color="#fff" /> : (
                <Text style={styles.ctaText} numberOfLines={1}>
                  {chosen ? t('maya.book.choose', { name: chosen.name, price: formatMoney(chosen.total, chosen.currency) }) : ''}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

function DetailLine({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.dLine}>
      <Text style={[styles.dLabel, bold && styles.dBold]}>{label}</Text>
      <Text style={[styles.dValue, bold && styles.dBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  mapWrap: { height: '36%' },
  back: { position: 'absolute', top: 48, left: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  tripPill: { position: 'absolute', top: 54, right: 16, backgroundColor: '#fff', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, elevation: 4 },
  tripText: { fontWeight: '800', color: colors.charcoal, fontSize: 13 },
  sheet: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -26, paddingHorizontal: 18, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: colors.charcoal },
  sub: { fontSize: 13, color: colors.slate, marginTop: 1 },
  refresh: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  scheduled: { marginTop: 6, color: colors.ocean, fontWeight: '700', fontSize: 13 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  empty: { textAlign: 'center', color: colors.slate, fontSize: 14.5, lineHeight: 20 },
  retry: { backgroundColor: colors.lavender, borderRadius: radius.pill, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: colors.ocean, fontWeight: '800' },
  sorts: { flexDirection: 'row', gap: 8, marginVertical: 10 },
  sort: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  sortOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  sortText: { fontSize: 12.5, fontWeight: '700', color: colors.charcoal },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, borderWidth: 1.5, borderColor: colors.line, marginBottom: 10, backgroundColor: '#fff' },
  cardOn: { borderColor: colors.ocean, backgroundColor: colors.lavenderSoft },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800', color: colors.ocean },
  name: { fontSize: 15.5, fontWeight: '800', color: colors.charcoal },
  rating: { fontSize: 13, color: '#E0A100', fontWeight: '700' },
  car: { fontSize: 13, color: colors.charcoal, marginTop: 1 },
  meta: { fontSize: 11.5, color: colors.slate, marginTop: 1 },
  eta: { fontSize: 12.5, fontWeight: '700', color: colors.ocean, marginTop: 2 },
  price: { fontSize: 17, fontWeight: '800', color: colors.charcoal },
  surge: { fontSize: 11.5, fontWeight: '800', color: '#D9480F', marginTop: 2 },
  detailToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6 },
  detailToggleText: { color: colors.ocean, fontWeight: '700', fontSize: 13 },
  detail: { backgroundColor: colors.lavenderSoft, borderRadius: 16, padding: 12, marginBottom: 6 },
  dLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  dLabel: { fontSize: 13, color: colors.slate, flex: 1 },
  dValue: { fontSize: 13, fontWeight: '700', color: colors.charcoal },
  dBold: { fontSize: 15, fontWeight: '800', color: colors.charcoal },
  cta: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ocean, borderRadius: 28, height: 58, marginTop: 4, marginBottom: 14, paddingHorizontal: 16 },
  ctaText: { color: '#fff', fontSize: 16.5, fontWeight: '800' },
});
