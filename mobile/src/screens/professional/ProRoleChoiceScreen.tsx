import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { useTranslation } from 'react-i18next';

export default function ProRoleChoiceScreen({ navigation }: any) {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.h1}>{t('screens.espaceProfessionnel')}</Text>
      <Text style={styles.bodyMuted}>{t('screens.choisissezVotreProfilPourAccederA')}</Text>

      <Pressable style={styles.card} onPress={() => navigation.navigate('ProIndependentAuth')}>
        <Text style={styles.icon}>🧍</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('screens.chauffeurIndependant')}</Text>
          <Text style={styles.sub}>{t('screens.jeGereMonPropreVehiculeMes')}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable style={styles.card} onPress={() => navigation.navigate('ProAgencyDriverLogin')}>
        <Text style={styles.icon}>🪪</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('screens.chauffeurDAgence')}</Text>
          <Text style={styles.sub}>{t('screens.monCompteAEteCreeEt')}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable style={styles.card} onPress={() => navigation.navigate('BecomeProfessional')}>
        <Text style={styles.icon}>🏢</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('screens.agenceDeTransport')}</Text>
          <Text style={styles.sub}>{t('screens.jeSouhaiteInscrireMonAgenceSur')}</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate('Welcome')}>
        <Text style={styles.backLink}>{t('screens.ceNEstPasMoi')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 24, paddingTop: 80 },
  h1: { ...typography.display, marginBottom: 6 },
  bodyMuted: { ...typography.bodyMuted, marginBottom: 28 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  icon: { fontSize: 26, marginRight: 14 },
  title: { fontSize: 15.5, fontWeight: '800', color: colors.charcoal },
  sub: { fontSize: 12, color: colors.slate, marginTop: 3, lineHeight: 16 },
  chevron: { fontSize: 22, color: colors.slate, marginLeft: 8 },
  backLink: { ...typography.bodyMuted, textAlign: 'center', marginTop: 20 },
});
