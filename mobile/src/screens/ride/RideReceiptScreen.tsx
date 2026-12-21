import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Share } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { ridesApi, RideReceipt, apiError } from '../../services/rides';

// Reçu d'une course à la demande (montants formatés par le serveur dans la devise du pays)
export default function RideReceiptScreen({ route, navigation }: any) {
  const { rideId } = route.params;
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<RideReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ridesApi.receipt(rideId).then(setReceipt).catch((err) => setError(apiError(err, t('ride.errors.generic'))));
  }, [rideId]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 20, paddingTop: 56 }}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('common.back')}</Text></Pressable>
      <Text style={[typography.display, { marginBottom: 16 }]}>{t('ride.receipt.title')}</Text>
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {!receipt && !error && <ActivityIndicator color={colors.ocean} />}
      {receipt && (
        <View style={styles.card}>
          <Text style={typography.h2}>{receipt.reference}</Text>
          <Text style={typography.bodyMuted}>{receipt.dateLabel}</Text>
          <View style={styles.sep} />
          <Text style={typography.body}>🟢 {receipt.from}</Text>
          <Text style={typography.body}>🔴 {receipt.to}</Text>
          <Text style={typography.caption}>{receipt.distanceKm} km · {receipt.durationMin} min</Text>
          {receipt.driver && (
            <>
              <View style={styles.sep} />
              <Text style={typography.caption}>{t('ride.receipt.driver')}</Text>
              <Text style={typography.body}>{receipt.driver.name}{receipt.driver.agencyName ? ` · ${receipt.driver.agencyName}` : ''}</Text>
              {receipt.vehicle && <Text style={typography.bodyMuted}>{receipt.vehicle.label} · {receipt.vehicle.plateNumber}</Text>}
            </>
          )}
          <View style={styles.sep} />
          {receipt.lines.map((l) => (
            <View key={l.key + l.label} style={styles.line}>
              <Text style={[typography.body, { flex: 1 }]}>{l.label}</Text>
              <Text style={typography.body}>{l.formatted}</Text>
            </View>
          ))}
          <View style={[styles.line, { marginTop: 8 }]}>
            <Text style={[typography.h2, { flex: 1 }]}>{t('ride.receipt.total')}</Text>
            <Text style={typography.h2}>{receipt.totalFormatted}</Text>
          </View>
          <Text style={[typography.caption, { marginTop: 4 }]}>
            {receipt.paymentStatus === 'PAID' ? t('ride.receipt.paidCash') : t('ride.receipt.pending')}
          </Text>
        </View>
      )}
      {receipt && (
        <Pressable style={styles.btn} onPress={() => Share.share({ message: receipt.text })}>
          <Text style={styles.btnText}>{t('ride.receipt.share')}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { color: colors.ocean, fontWeight: '700', marginBottom: 12 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 18, gap: 2 },
  sep: { height: 1, backgroundColor: colors.line, marginVertical: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  btn: { backgroundColor: colors.ocean, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  btnText: { color: colors.white, fontWeight: '800' },
});
