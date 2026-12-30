import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, softShadow } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { ridesApi, Ride } from '../../services/rides';

// Calendrier des trajets programmés : une pastille sur chaque jour qui a un trajet prévu.
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function statusInfo(r: Ride): { label: string; color: string; bg: string } {
  switch (r.status) {
    case 'DRIVER_ASSIGNED': case 'DRIVER_ARRIVED': case 'IN_PROGRESS':
      return { label: 'Chauffeur confirmé', color: colors.success, bg: '#E4F6EE' };
    case 'SEARCHING':
      return { label: 'Recherche d’un chauffeur', color: colors.ocean, bg: colors.lavender };
    case 'COMPLETED':
      return { label: 'Terminé', color: colors.slate, bg: colors.sand };
    case 'CANCELLED':
      return { label: 'Annulé', color: colors.danger, bg: '#FDEBEC' };
    default:
      return { label: 'Aucun chauffeur', color: colors.danger, bg: '#FDEBEC' };
  }
}

export default function RideCalendarScreen({ navigation, route }: any) {
  const { formatMoney } = useCountry();
  const focus: string | undefined = route?.params?.focus;
  const justBooked = !!route?.params?.booked;
  const start = focus ? new Date(focus) : new Date();
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1));
  const [selected, setSelected] = useState(() => ymd(start));
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    ridesApi.mine().then((all) => setRides(all.filter((r) => !!r.scheduledAt))).catch(() => {}).finally(() => setLoading(false));
  }, []));

  const byDay = useMemo(() => {
    const map: Record<string, Ride[]> = {};
    for (const r of rides) {
      const k = ymd(new Date(r.scheduledAt as string));
      (map[k] = map[k] || []).push(r);
    }
    for (const k of Object.keys(map)) map[k].sort((a, b) => new Date(a.scheduledAt as string).getTime() - new Date(b.scheduledAt as string).getTime());
    return map;
  }, [rides]);

  // Cases du mois : semaine commençant le lundi
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (Date | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= days; d++) out.push(new Date(month.getFullYear(), month.getMonth(), d));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);

  const today = ymd(new Date());
  const dayRides = byDay[selected] || [];
  const upcoming = rides.filter((r) => ['SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(r.status) && new Date(r.scheduledAt as string).getTime() > Date.now() - 3600000).length;
  const selDate = new Date(`${selected}T12:00:00`);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.charcoal} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Mes trajets programmés</Text>
          <Text style={styles.sub}>{upcoming ? `${upcoming} trajet${upcoming > 1 ? 's' : ''} à venir` : 'Aucun trajet à venir'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {justBooked && (
          <View style={styles.success}>
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            <Text style={styles.successText}>Trajet programmé. Un chauffeur le confirmera avant l’heure prévue.</Text>
          </View>
        )}

        <View style={[styles.card, softShadow]}>
          <View style={styles.monthRow}>
            <Pressable hitSlop={10} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <Ionicons name="chevron-back" size={22} color={colors.charcoal} />
            </Pressable>
            <Text style={styles.monthText}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Text>
            <Pressable hitSlop={10} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <Ionicons name="chevron-forward" size={22} color={colors.charcoal} />
            </Pressable>
          </View>
          <View style={styles.weekRow}>
            {WEEK.map((w, i) => <Text key={i} style={styles.weekText}>{w}</Text>)}
          </View>
          <View style={styles.grid}>
            {cells.map((d, i) => {
              if (!d) return <View key={i} style={styles.cell} />;
              const k = ymd(d);
              const has = !!byDay[k];
              const on = k === selected;
              return (
                <Pressable key={i} style={styles.cell} onPress={() => setSelected(k)}>
                  <View style={[styles.dayBubble, on && styles.dayOn, !on && k === today && styles.dayToday]}>
                    <Text style={[styles.dayText, on && { color: '#fff' }, !on && k === today && { color: colors.ocean }]}>{d.getDate()}</Text>
                  </View>
                  <View style={[styles.dot, has && { backgroundColor: on ? colors.ocean : colors.coral }]} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.dayTitle}>{selDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        {loading ? <ActivityIndicator color={colors.ocean} style={{ marginTop: 16 }} /> : dayRides.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={30} color={colors.slate} />
            <Text style={styles.emptyText}>Aucun trajet prévu ce jour.</Text>
          </View>
        ) : dayRides.map((r) => {
          const st = statusInfo(r);
          const at = new Date(r.scheduledAt as string);
          return (
            <Pressable key={r.id} style={[styles.ride, softShadow]} onPress={() => navigation.navigate(r.status === 'COMPLETED' ? 'RideReceipt' : 'RideTracking', { rideId: r.id })}>
              <View style={styles.time}>
                <Text style={styles.timeText}>{String(at.getHours()).padStart(2, '0')}:{String(at.getMinutes()).padStart(2, '0')}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.route} numberOfLines={1}>{r.pickup.name || 'Départ'}</Text>
                <Text style={styles.route} numberOfLines={1}>→ {r.dropoff.name || 'Destination'}</Text>
                <View style={[styles.badge, { backgroundColor: st.bg }]}><Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text></View>
              </View>
              <Text style={styles.price}>{formatMoney(r.price.final ?? r.price.total, r.currency)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.cta} onPress={() => navigation.navigate('RideBooking', { mode: 'RESERVE' })}>
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.ctaText}>Programmer un trajet</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 52, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 3 },
  title: { fontSize: 22, fontWeight: '800', color: colors.charcoal },
  sub: { fontSize: 13, color: colors.slate, marginTop: 2 },
  success: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#E4F6EE', borderRadius: 16, padding: 12, marginBottom: 12 },
  successText: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.charcoal, lineHeight: 18 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 14 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthText: { fontSize: 17, fontWeight: '800', color: colors.charcoal },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekText: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.slate },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3, height: 50 },
  dayBubble: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.ocean },
  dayToday: { backgroundColor: colors.lavender },
  dayText: { fontSize: 14.5, fontWeight: '700', color: colors.charcoal },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2, backgroundColor: 'transparent' },
  dayTitle: { fontSize: 16, fontWeight: '800', color: colors.charcoal, marginTop: 18, marginBottom: 10, textTransform: 'capitalize' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 26 },
  emptyText: { color: colors.slate, fontSize: 14 },
  ride: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: radius.md, padding: 12, marginBottom: 10 },
  time: { backgroundColor: colors.lavender, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 12 },
  timeText: { fontSize: 15, fontWeight: '800', color: colors.ocean },
  route: { fontSize: 14, fontWeight: '700', color: colors.charcoal },
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  badgeText: { fontSize: 11.5, fontWeight: '800' },
  price: { fontSize: 14.5, fontWeight: '800', color: colors.charcoal },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 24, backgroundColor: colors.sand },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.ocean, borderRadius: 28, height: 56 },
  ctaText: { color: '#fff', fontSize: 16.5, fontWeight: '800' },
});
