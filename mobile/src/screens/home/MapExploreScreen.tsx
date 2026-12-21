import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { colors, radius, typography } from '../../theme/colors';
import { api } from '../../services/api';
import { Agency } from '../../types';
import { useTranslation } from 'react-i18next';
import { useCountry } from '../../context/CountryContext';

export default function MapExploreScreen({ navigation }: any) {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const { t } = useTranslation();
  // Carte et repères des villes : configuration du pays choisi
  const { country } = useCountry();

  useEffect(() => {
    api.get('/agencies').then(({ data }) => setAgencies(data)).catch(() => {});
  }, []);

  return (
    <View style={styles.container}>
      <MapView key={country.id} style={StyleSheet.absoluteFillObject} initialRegion={country.map}>
        {/* Repères des villes du pays, à défaut de géolocalisation précise par agence */}
        {country.cities.map((city) => (
          <Marker
            key={city.id}
            coordinate={{ latitude: city.lat, longitude: city.lng }}
            title={city.name}
            pinColor={city.isCapital ? colors.ocean : colors.lagoon}
          />
        ))}
      </MapView>

      <Pressable style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>{t('common.back')}</Text>
      </Pressable>

      <View style={styles.bottomSheet}>
        <Text style={typography.h2}>{t('map.agencies', { count: agencies.length, country: country.name, context: country.id })}</Text>
        <Text style={typography.bodyMuted}>{t('map.chooseCity')}</Text>
        <Pressable style={styles.cta} onPress={() => navigation.navigate('AgencyList', {})}>
          <Text style={styles.ctaText}>{t('map.browse')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { position: 'absolute', top: 55, left: 16, backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 },
  backText: { fontWeight: '700', color: colors.charcoal },
  bottomSheet: { position: 'absolute', bottom: 24, left: 16, right: 16, backgroundColor: colors.white, borderRadius: radius.lg, padding: 18, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, elevation: 4 },
  cta: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center', marginTop: 14 },
  ctaText: { color: colors.white, fontWeight: '700', fontSize: 14 },
});
