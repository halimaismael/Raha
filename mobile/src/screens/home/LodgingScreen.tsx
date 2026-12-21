import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import i18n from '../../i18n';

export default function LodgingScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { country } = useCountry();
  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 60 }}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{i18n.t('screens.retour')}</Text></Pressable>

      <Text style={styles.icon}>🏝️</Text>
      <Text style={typography.display}>{t('home.lodging', { context: country.id })}</Text>
      <Text style={styles.body}>{i18n.t('screens.rahaPrepareUneSelectionDHebergements')}{country.flag} {country.name}{i18n.t('screens.hotelsMaisonsDHotesEtResidences')}</Text>
      <Text style={styles.body}>{i18n.t('screens.enAttendantLOuvertureDeCette')}</Text>

      <Pressable style={styles.primaryBtn} onPress={() => navigation.navigate('ChooseProvider', { purpose: i18n.t('screens.transfertAeroport'), title: i18n.t('screens.transfertAeroport') })}>
        <Text style={styles.primaryBtnText}>{i18n.t('screens.reserverMonTransfertAeroport')}</Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={() => navigation.navigate('MapExplore')}>
        <Text style={styles.secondaryBtnText}>{i18n.t('screens.decouvrirLesEndroitsAVisiter')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 18, fontSize: 15 },
  icon: { fontSize: 34, marginBottom: 10 },
  body: { fontSize: 14, color: colors.slate, lineHeight: 20, marginTop: 14 },
  primaryBtn: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 30 },
  primaryBtnText: { ...typography.button },
  secondaryBtn: { backgroundColor: colors.white, borderRadius: radius.pill, paddingVertical: 15, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: colors.line },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: colors.charcoal },
});
