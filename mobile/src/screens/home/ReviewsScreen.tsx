import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';

// Page des avis (ouverte depuis « Ils nous font confiance · +1M utilisateurs »).
// Avis d'exemple : à remplacer par de vrais avis quand ils seront collectés.
const REVIEWS = [
  { name: 'Amina S.', letter: 'A', bg: '#E9E2FF', fg: '#5B2FD6', stars: 5, date: '12/12/2026', text: 'Chauffeur ponctuel, voiture propre et prix annoncé avant le départ. Je recommande !' },
  { name: 'Mohamed K.', letter: 'M', bg: '#FFE3EC', fg: '#D6336C', stars: 5, date: '03/12/2026', text: "Très pratique pour réserver mes trajets en famille. L'application est simple et rapide." },
  { name: 'Sofia L.', letter: 'S', bg: '#DDF1FF', fg: '#1C7ED6', stars: 4, date: '28/11/2026', text: 'Bon service, le suivi en direct est rassurant. Un peu d\'attente aux heures de pointe.' },
  { name: 'Karim B.', letter: 'K', bg: '#E3F5E5', fg: '#2B8A3E', stars: 5, date: '19/11/2026', text: "J'utilise Raha chaque semaine pour aller au travail. Assistance très réactive." },
  { name: 'Yasmine T.', letter: 'Y', bg: '#FFEBD2', fg: '#D9480F', stars: 5, date: '07/11/2026', text: 'Livraison de colis rapide et sécurisée, mon destinataire était ravi.' },
];
const DISTRIBUTION: [number, number][] = [[5, 82], [4, 13], [3, 3], [2, 1], [1, 1]];

function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={i <= n ? 'star' : 'star-outline'} size={size} color="#F5B700" />
      ))}
    </View>
  );
}

export default function ReviewsScreen({ navigation }: any) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={colors.charcoal} />
        </Pressable>
        <Text style={styles.title}>{t('maya.reviewsTitle')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        {/* Note globale */}
        <View style={[styles.summary, softShadow]}>
          <View style={{ alignItems: 'center', paddingRight: 18 }}>
            <Text style={styles.score}>4,8</Text>
            <Stars n={5} size={15} />
            <Text style={styles.count}>+1M {t('maya.users')}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            {DISTRIBUTION.map(([star, pct]) => (
              <View key={star} style={styles.barRow}>
                <Text style={styles.barLabel}>{star}</Text>
                <View style={styles.barTrack}><View style={[styles.barFill, { width: `${pct}%` }]} /></View>
                <Text style={styles.barPct}>{pct}%</Text>
              </View>
            ))}
          </View>
        </View>

        {REVIEWS.map((r) => (
          <View key={r.name} style={[styles.review, softShadow]}>
            <View style={styles.reviewTop}>
              <View style={[styles.avatar, { backgroundColor: r.bg }]}><Text style={[styles.avatarText, { color: r.fg }]}>{r.letter}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{r.name}</Text>
                <Stars n={r.stars} />
              </View>
              <Text style={styles.date}>{r.date}</Text>
            </View>
            <Text style={styles.text}>{r.text}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 6 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.charcoal },
  summary: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, padding: 18, marginBottom: 16 },
  score: { fontSize: 44, fontWeight: '800', color: colors.charcoal, lineHeight: 50 },
  count: { fontSize: 11, color: colors.slate, marginTop: 4, fontWeight: '600' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 10, fontSize: 11, fontWeight: '700', color: colors.slate },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.lavender, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.ocean },
  barPct: { width: 30, fontSize: 10.5, color: colors.slate, textAlign: 'right' },
  review: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 16, marginBottom: 12 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontWeight: '800' },
  name: { fontSize: 14.5, fontWeight: '800', color: colors.charcoal, marginBottom: 2 },
  date: { fontSize: 11, color: colors.slate },
  text: { fontSize: 13.5, color: colors.charcoal, lineHeight: 19, marginTop: 10 },
});
