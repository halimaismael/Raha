import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { useTranslation } from 'react-i18next';

// Écran d'explication affiché avant de lancer une location de voiture
// (service "Louer une voiture" de MesServicesScreen / raccourci du menu latéral).
export default function RentalIntroScreen({ navigation }: any) {
  const { t } = useTranslation();
  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingTop: 60, paddingBottom: 40 }}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('screens.retour')}</Text></Pressable>

      <Image source={require('../../../assets/services/location.jpg')} style={styles.image} resizeMode="cover" />

      <Text style={typography.display}>{t('screens.louerUneVoitureEtDeplacezVous')}</Text>
      <Text style={styles.body}>{t('screens.choisissezUnVehiculeMisEnLocation')}</Text>

      <View style={styles.stepsCard}>
        <Step icon="🏢" text={t('screens.choisissezUneAgenceOuUnParticulier')} />
        <Step icon="🚘" text={t('screens.filtrezParMarqueEtTypeDe')} />
        <Step icon="🗓️" text={t('screens.selectionnezVosDatesParmiLesPeriodes')} />
        <Step icon="💳" text={t('screens.voyezLePrixTotalAvantDe')} />
      </View>

      <Pressable
        style={styles.cta}
        onPress={() => navigation.navigate('RentalProviderChoice')}
      >
        <Text style={styles.ctaText}>{t('screens.continuer')}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Step({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepIcon}>{icon}</Text>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
  image: { width: '100%', height: 160, borderRadius: radius.lg, marginBottom: 20 },
  body: { ...typography.bodyMuted, marginTop: 10, lineHeight: 21 },
  stepsCard: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 16, marginTop: 24, borderWidth: 1, borderColor: colors.line },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 12 },
  stepIcon: { fontSize: 18 },
  stepText: { ...typography.body, flex: 1, fontSize: 13.5 },
  cta: { backgroundColor: colors.coral, borderRadius: radius.pill, paddingVertical: 17, alignItems: 'center', marginTop: 30 },
  ctaText: { ...typography.button, fontSize: 16 },
});
