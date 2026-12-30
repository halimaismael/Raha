import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { activitiesApi, ActivityRow } from '../../services/activities';

// Détail d'une activité (trajet, commande, course moto ou colis), lu en base.
export const KIND_META: Record<string, { emoji: string; labelKey: string }> = {
  RIDE: { emoji: '🚗', labelKey: 'maya.kRide' },
  ORDER: { emoji: '🍔', labelKey: 'maya.kOrder' },
  MOTO: { emoji: '🛵', labelKey: 'maya.kMoto' },
  PARCEL: { emoji: '📦', labelKey: 'maya.kParcel' },
};
export const STATUS_META: Record<string, { key: string; bg: string; fg: string }> = {
  COMPLETED: { key: 'maya.stDone', bg: '#DDF5E8', fg: '#1E8A5B' },
  ONGOING: { key: 'maya.stOngoing', bg: '#E3D9FF', fg: '#5B2FD6' },
  DELIVERED: { key: 'maya.stDelivered', bg: '#E9E2FF', fg: '#6C3CE9' },
  PENDING: { key: 'maya.stPending', bg: '#FFF1C9', fg: '#A16207' },
  CANCELLED: { key: 'maya.stCancelled', bg: '#FFE3E3', fg: '#C92A2A' },
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={[styles.section, softShadow]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Line({ label, value, bold }: { label: string; value?: string | null; bold?: boolean }) {
  if (!value) return null;
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.lineValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

export default function ActivityDetailScreen({ navigation, route }: any) {
  const { t } = useTranslation();
  const { formatMoney, formatDate, formatTime } = useCountry();
  const [item, setItem] = useState<ActivityRow | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    activitiesApi.one(route.params.id).then(setItem).catch(() => setError(true));
  }, [route.params.id]);

  const kind = item ? KIND_META[item.kind] : null;
  const st = item ? STATUS_META[item.status] : null;
  const d = item?.details || {};
  const money = (n: number) => formatMoney(n, item?.currency);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={colors.charcoal} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('maya.detailTitle')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {!item ? (
        error
          ? <Text style={styles.error}>{t('maya.detailError')}</Text>
          : <ActivityIndicator style={{ marginTop: 40 }} color={colors.ocean} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
          {/* Résumé */}
          <View style={[styles.hero, softShadow]}>
            <View style={styles.heroIcon}><Text style={{ fontSize: 38 }}>{kind?.emoji}</Text></View>
            <Text style={styles.heroKind}>{kind && t(kind.labelKey)} • {formatDate(item.occurredAt, { day: '2-digit', month: 'short' })} {formatTime(item.occurredAt)}</Text>
            <Text style={styles.heroTitle}>{item.title}</Text>
            <Text style={styles.heroPrice}>{money(item.priceMinor)}</Text>
            {st && <View style={[styles.status, { backgroundColor: st.bg }]}><Text style={[styles.statusText, { color: st.fg }]}>{t(st.key)}</Text></View>}
            <Text style={styles.ref}>{item.reference}</Text>
          </View>

          {/* Trajet / livraison */}
          {(d.pickup || d.dropoff || d.restaurant) && (
            <Section title={t(item.kind === 'ORDER' ? 'maya.dDelivery' : 'maya.dItinerary')}>
              {d.restaurant && <Line label={t('maya.dRestaurant')} value={d.restaurant} />}
              {d.pickup && <Line label={t('maya.dFrom')} value={d.pickup} />}
              {(d.dropoff || d.address) && <Line label={t('maya.dTo')} value={d.dropoff || d.address} />}
              {d.distanceKm != null && <Line label={t('maya.dDistance')} value={`${String(d.distanceKm).replace('.', ',')} km · ${d.durationMin} min`} />}
              {d.eta && <Line label={t('maya.dEta')} value={d.eta} />}
            </Section>
          )}

          {/* Colis */}
          {d.parcel && (
            <Section title={t('maya.dParcel')}>
              <Line label={t('maya.dContent')} value={d.parcel} />
              <Line label={t('maya.dRecipient')} value={d.recipient} />
              <Line label={t('maya.dTracking')} value={d.tracking} />
            </Section>
          )}

          {/* Chauffeur / livreur */}
          {(d.driver || d.courier) && (
            <Section title={t(d.driver ? 'maya.dDriver' : 'maya.dCourier')}>
              <Line label={t('maya.dName')} value={(d.driver || d.courier).name} />
              <Line label={t('maya.dRating')} value={`★ ${String((d.driver || d.courier).rating).replace('.', ',')}`} />
              <Line label={t('maya.dVehicle')} value={d.vehicle} />
            </Section>
          )}

          {/* Suivi */}
          {Array.isArray(d.timeline) && (
            <Section title={t('maya.dTracking2')}>
              {d.timeline.map((s: any, i: number) => (
                <View key={i} style={styles.step}>
                  <View style={[styles.stepDot, !s.time && styles.stepDotTodo]} />
                  <Text style={styles.stepLabel}>{s.label}</Text>
                  <Text style={styles.stepTime}>{s.time || '…'}</Text>
                </View>
              ))}
            </Section>
          )}

          {/* Paiement */}
          <Section title={t('maya.dPayment')}>
            {Array.isArray(d.lines) && d.lines.map((l: any, i: number) => (
              <Line key={i} label={l.label} value={money(l.amountMinor)} />
            ))}
            <View style={styles.sep} />
            <Line label={t('maya.dTotal')} value={money(item.priceMinor)} bold />
            <Line label={t('maya.dMethod')} value={d.payment} />
          </Section>

          {item.isDemo && <Text style={styles.demo}>{t('maya.demoNote')}</Text>}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 6 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: colors.charcoal },
  error: { textAlign: 'center', color: colors.slate, marginTop: 40, paddingHorizontal: 30 },
  hero: { backgroundColor: colors.white, borderRadius: radius.lg, alignItems: 'center', padding: 20, marginBottom: 14 },
  heroIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroKind: { fontSize: 12.5, color: colors.slate, fontWeight: '600' },
  heroTitle: { fontSize: 20, fontWeight: '800', color: colors.charcoal, marginTop: 4, textAlign: 'center' },
  heroPrice: { fontSize: 24, fontWeight: '800', color: colors.ocean, marginTop: 6 },
  status: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10 },
  statusText: { fontSize: 12.5, fontWeight: '800' },
  ref: { fontSize: 11, color: colors.slate, marginTop: 10, letterSpacing: 0.5 },
  section: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 16, marginBottom: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.charcoal, marginBottom: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 },
  lineLabel: { fontSize: 13, color: colors.slate, flexShrink: 1 },
  lineValue: { fontSize: 13, fontWeight: '700', color: colors.charcoal, flex: 1, textAlign: 'right' },
  bold: { fontSize: 15, fontWeight: '800', color: colors.charcoal },
  sep: { height: 1, backgroundColor: colors.line, marginVertical: 8 },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 },
  stepDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ocean },
  stepDotTodo: { backgroundColor: colors.line },
  stepLabel: { flex: 1, fontSize: 13, color: colors.charcoal, fontWeight: '600' },
  stepTime: { fontSize: 12.5, color: colors.slate, fontWeight: '700' },
  demo: { textAlign: 'center', fontSize: 11, color: colors.slate, marginTop: 4 },
});
