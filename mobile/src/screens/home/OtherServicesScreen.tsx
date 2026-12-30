import React from 'react';
import { Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '../../theme/colors';
import { useServices, AppService } from '../../constants/services';
import { ServiceTile, TileGrid, SERVICE_VISUALS } from '../../components/maya';

// « Services divers » : tous les autres services ouverts dans le pays
// (livraison de colis, transfert aéroport, élégance, noces, etc.).
export default function OtherServicesScreen({ navigation }: any) {
  const { t } = useTranslation();
  const services = useServices();

  function open(s: AppService) {
    if (s.type === 'MAP') navigation.navigate('MapExplore');
    else if (s.type === 'BUS') navigation.navigate('TripSearch', { type: 'BUS' });
    else if (s.key === 'COURSES') navigation.navigate('CoursesIntro', { purpose: s.purpose, title: s.title });
    else if (s.key === 'LOCATION') navigation.navigate('RentalIntro');
    else if (s.key === 'MWANA') navigation.navigate('MwanaForm', { purpose: s.purpose, title: s.title });
    else if (s.type === 'VOITURE') navigation.navigate('ChooseProvider', { purpose: s.purpose, title: s.title });
    else navigation.navigate('AgencyList', { type: 'CAMION', purpose: s.purpose });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: 60, paddingBottom: 30 }}>
      <Pressable style={styles.back} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ {t('maya.back')}</Text></Pressable>
      <Text style={styles.title}>{t('maya.otherServices')}</Text>
      <TileGrid columns={3}>
        {services.map((s) => {
          const v = SERVICE_VISUALS[s.key] || { emoji: '🚐', tint: colors.lavender };
          return <ServiceTile key={s.key} label={s.title} emoji={v.emoji} tint={v.tint} onPress={() => open(s)} />;
        })}
      </TileGrid>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { paddingHorizontal: 20, paddingVertical: 6, alignSelf: 'flex-start' },
  backText: { fontSize: 15, fontWeight: '700', color: colors.ocean },
  title: { fontSize: 28, fontWeight: '800', color: colors.charcoal, marginHorizontal: 20, marginVertical: 14 },
});
