import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { api } from '../../services/api';
import { ridesApi } from '../../services/rides';
import { activitiesApi, ActivityRow } from '../../services/activities';
import { KIND_META } from './ActivityDetailScreen';

// Onglet « Activité » (design Raha) : filtres, bandeau Raha+ et chronologie
// des dernières activités (courses + réservations de l'usager).
//
// Les activités viennent de la base de données (/api/activities). Tant que
// l'usager n'en a aucune, des exemples sont créés (réellement) dans son compte
// pour montrer le design. Mettre SHOW_DEMO_ACTIVITY à false pour désactiver.
const SHOW_DEMO_ACTIVITY = true;
const CATEGORY: Record<string, Exclude<Filter, 'ALL'>> = { RIDE: 'RIDES', MOTO: 'RIDES', ORDER: 'ORDERS', PARCEL: 'DELIVERIES' };
const TONE_OF: Record<string, Tone> = { COMPLETED: 'done', ONGOING: 'ongoing', DELIVERED: 'delivered', PENDING: 'neutral', CANCELLED: 'cancelled' };
const STATUS_KEY: Record<string, string> = { COMPLETED: 'maya.stDone', ONGOING: 'maya.stOngoing', DELIVERED: 'maya.stDelivered', PENDING: 'maya.stPending', CANCELLED: 'maya.stCancelled' };

type Filter = 'ALL' | 'ORDERS' | 'RIDES' | 'DELIVERIES';
type Tone = 'done' | 'ongoing' | 'delivered' | 'neutral' | 'cancelled';

interface Activity {
  id: string;
  category: Exclude<Filter, 'ALL'>;
  emoji: string;
  kind: string;      // « Trajet », « Commande »…
  time: string;
  title: string;
  price: string;
  status: string;
  tone: Tone;
  onPress?: () => void;
}

const TONES: Record<Tone, { bg: string; fg: string }> = {
  done: { bg: '#DDF5E8', fg: '#1E8A5B' },
  ongoing: { bg: '#E3D9FF', fg: '#5B2FD6' },
  delivered: { bg: '#E9E2FF', fg: '#6C3CE9' },
  neutral: { bg: '#FFF1C9', fg: '#A16207' },
  cancelled: { bg: '#FFE3E3', fg: '#C92A2A' },
};

export default function ActivityScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { formatMoney, formatTime } = useCountry();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [onlyOngoing, setOnlyOngoing] = useState(false);
  const [real, setReal] = useState<Activity[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    (async () => {
      const items: (Activity & { sort?: number })[] = [];

      // 1) Activités enregistrées en base (avec détail)
      let rows: ActivityRow[] = [];
      try {
        rows = await activitiesApi.mine();
        if (rows.length === 0 && SHOW_DEMO_ACTIVITY) rows = await activitiesApi.demo();
      } catch { /* backend pas encore à jour ou hors ligne */ }
      rows.forEach((r) => {
        items.push({
          id: `act-${r.id}`, category: CATEGORY[r.kind] || 'RIDES', emoji: KIND_META[r.kind]?.emoji || '🎫',
          kind: t(KIND_META[r.kind]?.labelKey || 'maya.kRide'), time: formatTime(r.occurredAt), title: r.title,
          price: formatMoney(r.priceMinor, r.currency) + (r.itemCount ? ` · ${r.itemCount === 1 ? t('maya.oneItem') : `${r.itemCount} ${t('maya.items')}`}` : ''),
          status: t(STATUS_KEY[r.status] || 'maya.stDone'), tone: TONE_OF[r.status] || 'done',
          onPress: () => navigation.navigate('ActivityDetail', { id: r.id }),
          sort: new Date(r.occurredAt).getTime(),
        });
      });

      // 2) Courses à la demande
      try {
        const rides = await ridesApi.mine();
        rides.forEach((r) => {
          const ok = r.status === 'COMPLETED';
          const bad = r.status === 'CANCELLED' || r.status === 'NO_DRIVER';
          items.push({
            id: `ride-${r.id}`, category: 'RIDES', emoji: '🚗', kind: t('maya.kRide'),
            time: formatTime(r.requestedAt), title: r.dropoff?.name || r.pickup?.name || '—',
            price: formatMoney(r.price.final ?? r.price.total, r.currency),
            status: ok ? t('maya.stDone') : bad ? t('maya.stCancelled') : t('maya.stOngoing'),
            tone: ok ? 'done' : bad ? 'cancelled' : 'ongoing',
            onPress: () => navigation.navigate(ok ? 'RideReceipt' : 'RideTracking', { rideId: r.id }),
            sort: new Date(r.requestedAt).getTime(),
          });
        });
      } catch { /* idem */ }

      // 3) Réservations via agences
      try {
        const { data } = await api.get('/bookings/mine');
        (data as any[]).forEach((b) => {
          const parcel = b.bookingType === 'CARGO_MOVING';
          const done = b.status === 'COMPLETED';
          const bad = b.status === 'CANCELLED' || b.status === 'REJECTED' || b.status === 'EXPIRED';
          items.push({
            id: `booking-${b.id}`, category: parcel ? 'DELIVERIES' : 'RIDES', emoji: parcel ? '📦' : '🎫',
            kind: parcel ? t('maya.kParcel') : t('maya.kBooking'), time: formatTime(b.scheduledDate),
            title: b.pickupName || `${b.vehicle?.brand ?? ''} ${b.vehicle?.model ?? ''}`.trim() || b.reference,
            price: formatMoney(b.totalPrice, b.currency),
            status: done ? (parcel ? t('maya.stDelivered') : t('maya.stDone')) : bad ? t('maya.stCancelled') : b.status === 'PENDING' ? t('maya.stPending') : b.status === 'CONFIRMED' ? t('maya.stConfirmed') : t('maya.stOngoing'),
            tone: done ? (parcel ? 'delivered' : 'done') : bad ? 'cancelled' : b.status === 'PENDING' ? 'neutral' : 'ongoing',
            onPress: () => navigation.navigate('MyBookings'),
            sort: new Date(b.scheduledDate).getTime(),
          });
        });
      } catch { /* idem */ }

      items.sort((x, y) => (y.sort || 0) - (x.sort || 0));
      if (!cancelled) { setReal(items); setLoaded(true); }
    })();
    return () => { cancelled = true; };
  }, [t, formatMoney, formatTime, navigation]));

  const demo: Activity[] = useMemo(() => [
    { id: 'd1', category: 'RIDES', emoji: '🚗', kind: t('maya.kRide'), time: '16:41', title: '12 Trav. de la Pivolière', price: '7,60€', status: t('maya.stDone'), tone: 'done' },
    { id: 'd2', category: 'ORDERS', emoji: '🍔', kind: t('maya.kOrder'), time: '23:05', title: 'Chicken Spot', price: `8,40€ · ${t('maya.oneItem')}`, status: t('maya.stOngoing'), tone: 'ongoing' },
    { id: 'd3', category: 'RIDES', emoji: '🛵', kind: t('maya.kMoto'), time: '14:20', title: 'Centre-ville', price: '2,50€', status: t('maya.stDone'), tone: 'done' },
    { id: 'd4', category: 'DELIVERIES', emoji: '📦', kind: t('maya.kParcel'), time: '12:15', title: 'Livraison de colis', price: '3,20€', status: t('maya.stDelivered'), tone: 'delivered' },
  ], [t]);

  // Repli (backend injoignable) : exemples locaux, non cliquables
  const source = loaded && real.length === 0 && SHOW_DEMO_ACTIVITY ? demo : real;
  const items = source.filter((a) =>
    (filter === 'ALL' || a.category === filter) && (!onlyOngoing || a.tone === 'ongoing'));

  const filters: [Filter, string][] = [
    ['ALL', t('maya.fAll')], ['ORDERS', t('maya.fOrders')], ['RIDES', t('maya.fRides')], ['DELIVERIES', t('maya.fDeliveries')],
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: 58, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('maya.activity')}</Text>
          <Text style={styles.subtitle}>{t('maya.activitySubtitle')}</Text>
        </View>
        <Pressable style={[styles.funnel, onlyOngoing && { backgroundColor: colors.oceanDark }]} onPress={() => setOnlyOngoing((v) => !v)}>
          <Ionicons name="filter" size={22} color={colors.white} />
        </Pressable>
      </View>

      {/* Filtres */}
      <View style={styles.pills}>
        {filters.map(([key, label]) => (
          <Pressable key={key} style={[styles.pill, filter === key && styles.pillActive]} onPress={() => setFilter(key)}>
            <Text style={[styles.pillText, filter === key && styles.pillTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Raha+ */}
      <Pressable style={styles.plus} onPress={() => navigation.navigate('ServiceSoon', { key: 'PLUS' })}>
        <View style={{ flex: 1 }}>
          <View style={styles.plusTitleRow}>
            <Text style={{ fontSize: 26 }}>👑</Text>
            <Text style={styles.plusTitle}>Raha+</Text>
          </View>
          <Text style={styles.plusText}>{t('maya.plusText')}</Text>
          <View style={styles.plusBtn}>
            <Text style={styles.plusBtnText}>{t('maya.discover')}</Text>
            <Ionicons name="arrow-forward" size={13} color={colors.charcoal} />
          </View>
        </View>
        <Text style={styles.plusEmoji}>🎁</Text>
      </Pressable>

      {/* Dernières activités */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{t('maya.lastActivities')}</Text>
        <Pressable style={styles.seeAll} onPress={() => navigation.navigate('MyBookings')}>
          <Text style={styles.seeAllText}>{t('maya.seeAll')}</Text>
          <Ionicons name="arrow-forward" size={13} color={colors.ocean} />
        </Pressable>
      </View>

      <View style={styles.timeline}>
        <View style={styles.line} />
        {items.map((a) => {
          const tone = TONES[a.tone];
          return (
            <View key={a.id} style={styles.itemRow}>
              <View style={styles.dot} />
              <Pressable style={[styles.card, softShadow]} onPress={a.onPress} disabled={!a.onPress}>
                <View style={styles.cardIcon}><Text style={{ fontSize: 24 }}>{a.emoji}</Text></View>
                <View style={styles.cardBody}>
                  <Text style={styles.kind} numberOfLines={1}>{a.kind} • {a.time}</Text>
                  <Text style={styles.cardTitle} numberOfLines={1}>{a.title}</Text>
                  <View style={styles.bottomRow}>
                    <Text style={styles.price} numberOfLines={1}>{a.price}</Text>
                    <View style={[styles.status, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.statusText, { color: tone.fg }]} numberOfLines={1}>{a.status}</Text>
                    </View>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.charcoal} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20 },
  title: { fontSize: 36, fontWeight: '800', color: colors.charcoal, letterSpacing: -0.5 },
  subtitle: { fontSize: 13.5, color: colors.ocean, fontWeight: '600', marginTop: 2 },
  funnel: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.ocean, alignItems: 'center', justifyContent: 'center', marginTop: 4 },

  pills: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginTop: 18 },
  pill: { flex: 1, alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 10, borderWidth: 1, borderColor: colors.line },
  pillActive: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  pillText: { fontSize: 12.5, fontWeight: '700', color: colors.charcoal },
  pillTextActive: { color: colors.white },

  plus: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.onyx, marginHorizontal: 20, marginTop: 18, borderRadius: radius.lg, padding: 20, overflow: 'hidden' },
  plusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  plusTitle: { fontSize: 26, fontWeight: '800', color: colors.white },
  plusText: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  plusBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9, marginTop: 14 },
  plusBtnText: { fontSize: 13, fontWeight: '800', color: colors.charcoal },
  plusEmoji: { fontSize: 72, marginRight: 4 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: colors.charcoal, flexShrink: 1 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.lavender, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  seeAllText: { fontSize: 12.5, fontWeight: '700', color: colors.ocean },

  timeline: { paddingLeft: 20, paddingRight: 16 },
  line: { position: 'absolute', left: 25, top: 20, bottom: 20, width: 2, backgroundColor: colors.lagoon, opacity: 0.6 },
  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ocean, marginRight: 12, marginLeft: 0, borderWidth: 2, borderColor: colors.sand },
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, padding: 12, gap: 10 },
  cardIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1, minWidth: 0 },
  kind: { fontSize: 11.5, color: colors.slate, fontWeight: '600' },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.charcoal, marginTop: 1 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  price: { fontSize: 12.5, color: colors.slate, flexShrink: 1 },
  status: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  statusText: { fontSize: 10.5, fontWeight: '800' },
});
