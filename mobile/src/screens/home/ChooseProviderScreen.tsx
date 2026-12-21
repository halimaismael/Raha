import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { useTranslation } from 'react-i18next';

export default function ChooseProviderScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { purpose, title, scheduledDateISO } = route.params || {};

  function choose(ownerType?: 'AGENCE' | 'PARTICULIER') {
    navigation.navigate('TripDetails', {
      purpose,
      title: title || t('screens.voituresDisponibles'),
      ownerType,
      scheduledDateISO,
    });
  }

  return (
    <View style={styles.container}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('screens.retour')}</Text></Pressable>
      <Text style={typography.display}>{t('screens.quiVousConduit')}</Text>
      <Text style={typography.bodyMuted}>{t('screens.choisissezUneVoitureDAgenceOu')}</Text>

      <Pressable style={styles.card} onPress={() => choose('AGENCE')}>
        <Text style={styles.icon}>🏢</Text>
        <View style={{ flex: 1 }}>
          <Text style={typography.h1}>{t('screens.uneAgence')}</Text>
          <Text style={typography.bodyMuted}>{t('screens.vehiculesProfessionnelsChauffeursAssermentes')}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable style={styles.card} onPress={() => choose('PARTICULIER')}>
        <Text style={styles.icon}>🚗</Text>
        <View style={{ flex: 1 }}>
          <Text style={typography.h1}>{t('screens.unChauffeur')}</Text>
          <Text style={typography.bodyMuted}>{t('screens.chauffeursIndependantsDeLaRegion')}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable style={styles.cardAll} onPress={() => choose(undefined)}>
        <Text style={styles.allText}>{t('screens.voirToutesLesOptionsAgencesParticuliers')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 20, paddingTop: 60 },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, padding: 18, marginTop: 20, borderWidth: 1, borderColor: colors.line, gap: 16 },
  icon: { fontSize: 32 },
  chevron: { fontSize: 24, color: colors.slate },
  cardAll: { alignItems: 'center', paddingVertical: 18, marginTop: 8 },
  allText: { fontSize: 13, fontWeight: '700', color: colors.gold },
});
