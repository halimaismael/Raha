import React from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius } from '../theme/colors';

// Carte « Commander une course » de l'accueil (course à la demande)
export default function RideNowCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Text style={styles.icon}>🚕</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{t('ride.homeCta.title')}</Text>
        <Text style={styles.subtitle}>{t('ride.homeCta.subtitle')}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 14, padding: 16,
    borderRadius: radius.lg, backgroundColor: colors.ocean, gap: 12,
  },
  icon: { fontSize: 30 },
  title: { color: colors.white, fontSize: 17, fontWeight: '800' },
  subtitle: { color: '#D7EFEC', fontSize: 13, marginTop: 2 },
  chevron: { color: colors.white, fontSize: 28, fontWeight: '300' },
});
