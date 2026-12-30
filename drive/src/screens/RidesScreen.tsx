import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius } from '../theme';
import { Header } from '../components/ui';
import { ridesApi, getMe, money, Ride, Me } from '../services/rides';

const ST: Record<string, { t: string; c: string }> = {
  COMPLETED: { t: 'Terminée', c: colors.success }, CANCELLED: { t: 'Annulée', c: colors.danger },
  IN_PROGRESS: { t: 'En cours', c: colors.primary }, DRIVER_ASSIGNED: { t: 'En route', c: colors.primary }, DRIVER_ARRIVED: { t: 'Sur place', c: colors.primary },
};

export default function RidesScreen() {
  const [rides, setRides] = useState<Ride[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  useFocusEffect(useCallback(() => {
    ridesApi.history().then(setRides).catch(() => setRides([]));
    getMe().then(setMe).catch(() => {});
  }, []));
  return (
    <View style={s.container}>
      <Header title="Mes courses" />
      {rides === null ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : (
        <FlatList
          data={rides}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          ListEmptyComponent={<Text style={s.empty}>Aucune course pour le moment. Passez en ligne depuis l'accueil.</Text>}
          renderItem={({ item }) => {
            const st = ST[item.status] || { t: item.status, c: colors.muted };
            return (
              <View style={s.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={s.date}>{new Date(item.requestedAt).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                  <Text style={[s.status, { color: st.c }]}>{st.t}</Text>
                </View>
                <Text style={s.route} numberOfLines={1}>{item.pickup.name || 'Départ'}</Text>
                <Text style={s.route2} numberOfLines={1}>→ {item.dropoff.name || 'Destination'}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                  <Text style={s.meta}>{item.distanceKm} km · {item.durationMin} min</Text>
                  <Text style={s.price}>{item.status === 'COMPLETED' && item.earnings ? `+ ${money(item.earnings.net, item.currency, me?.currencyDecimals ?? 0)}` : ''}</Text>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 50, paddingHorizontal: 30, lineHeight: 21 },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  date: { color: colors.muted, fontSize: 13 },
  status: { fontWeight: '800', fontSize: 13 },
  route: { fontSize: 15.5, fontWeight: '800', color: colors.ink, marginTop: 8 },
  route2: { fontSize: 14, color: colors.ink, marginTop: 2 },
  meta: { color: colors.muted, fontSize: 13 },
  price: { color: colors.success, fontWeight: '800', fontSize: 15 },
});
