import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { ridesApi, Ride } from '../../services/rides';

// Historique des courses à la demande du passager
const STATUS_COLORS: Record<string, string> = {
  COMPLETED: colors.success, CANCELLED: colors.danger, NO_DRIVER: colors.danger,
};

export default function MyRidesScreen({ navigation, embedded }: any) {
  const { t } = useTranslation();
  const { formatMoney, formatDate, formatTime } = useCountry();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    ridesApi.mine().then(setRides).catch(() => {}).finally(() => setLoading(false));
  }, []));

  return (
    <View style={[styles.container, embedded && { paddingTop: 4 }]}>
      {!embedded && (
        <>
          <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('common.back')}</Text></Pressable>
          <Text style={[typography.display, { marginBottom: 12 }]}>{t('ride.history.title')}</Text>
        </>
      )}
      {loading ? <ActivityIndicator color={colors.ocean} /> : (
        <FlatList
          data={rides}
          keyExtractor={(r) => r.id}
          ListEmptyComponent={<Text style={typography.bodyMuted}>{t('ride.history.empty')}</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => navigation.navigate(item.status === 'COMPLETED' ? 'RideReceipt' : 'RideTracking', { rideId: item.id })}
            >
              <View style={{ flex: 1 }}>
                <Text style={typography.caption}>{formatDate(item.requestedAt)} · {formatTime(item.requestedAt)}</Text>
                <Text style={styles.route} numberOfLines={1}>{item.pickup.name || '—'} → {item.dropoff.name || '—'}</Text>
                <Text style={[styles.status, { color: STATUS_COLORS[item.status] || colors.ocean }]}>{t(`ride.status.${item.status}`)}</Text>
              </View>
              <Text style={styles.price}>{formatMoney(item.price.final ?? item.price.total, item.currency)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 20, paddingTop: 56 },
  back: { color: colors.ocean, fontWeight: '700', marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, padding: 14, marginBottom: 10, gap: 10 },
  route: { fontSize: 15, fontWeight: '600', color: colors.charcoal, marginVertical: 2 },
  status: { fontSize: 12, fontWeight: '700' },
  price: { fontSize: 16, fontWeight: '800', color: colors.charcoal },
});
