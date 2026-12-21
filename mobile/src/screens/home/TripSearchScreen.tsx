import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Pressable } from 'react-native';
import { colors, typography } from '../../theme/colors';
import TripCard from '../../components/TripCard';
import { api } from '../../services/api';
import { Trip } from '../../types';
import { useTranslation } from 'react-i18next';

export default function TripSearchScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { type, origin, destination } = route.params || {};
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/trips/search', { params: { type, origin, destination } });
        setTrips(data);
      } catch (e) {
        console.warn(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('screens.retour')}</Text></Pressable>
        <Text style={typography.display}>{t('screens.trajetsDisponibles')}</Text>
        <Text style={typography.bodyMuted}>
          {origin || t('screens.depart')} → {destination || t('screens.toutesDestinations')}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.ocean} />
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20 }}
          renderItem={({ item }) => (
            <TripCard trip={item} onPress={() => navigation.navigate('Booking', { vehicle: item.vehicle, trip: item })} />
          )}
          ListEmptyComponent={
            <Text style={typography.bodyMuted}>{t('screens.aucunTrajetTrouveEssayezUneAutre')}</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 10 },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
});
