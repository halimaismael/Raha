import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ActivityIndicator, Linking } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { api } from '../../services/api';
import { Booking } from '../../types';
import { useCountry } from '../../context/CountryContext';
import PhoneInput from '../../components/PhoneInput';
import { useTranslation } from 'react-i18next';

// gateway : passerelle réelle (PAWAPAY, CINETPAY, STRIPE) ou SIMULATED
type Provider = { code: string; label: string; gateway?: string };
// Ces passerelles ouvrent leur propre page de paiement : pas de numéro à saisir ici
const HOSTED_GATEWAYS = ['CINETPAY', 'STRIPE'];

export default function PaymentScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { booking }: { booking: Booking } = route.params;
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(booking.paymentMethod === 'CASH_ON_BOARD');
  const { formatMoney } = useCountry();
  // Le mobile money varie selon le pays : la liste vient du backend
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const hosted = HOSTED_GATEWAYS.includes(providers?.find((p) => p.code === provider)?.gateway || '');

  useEffect(() => {
    const headers = booking.countryId ? { 'X-Country': booking.countryId } : undefined;
    api.get('/payments/providers', { headers })
      .then(({ data }) => {
        setProviders(data.providers);
        setProvider(data.providers[0]?.code || null);
      })
      .catch(() => {
        // Backend pas encore multi-pays : fournisseur historique des Comores
        setProviders([{ code: 'HOLLUPAY', label: 'HolluPay' }]);
        setProvider('HolluPay');
      });
  }, [booking.countryId]);

  async function handlePay() {
    if (!phone && !hosted) return Alert.alert(t('screens.numeroRequis'), t('screens.entrezLeNumeroMobileMoneyA'));
    setLoading(true);
    try {
      const { data } = await api.post(`/payments/${booking.id}/mobile-money/initiate`, { phoneNumber: phone || undefined, provider });
      // Page de paiement sécurisée (CinetPay, Stripe, Wave...) : ouverte dans le navigateur
      if (data?.redirectUrl) await Linking.openURL(data.redirectUrl);
      setDone(true);
    } catch (err: any) {
      Alert.alert(t('screens.paiementImpossible'), err?.response?.data?.message || t('screens.reessayez'));
    } finally {
      setLoading(false);
    }
  }

  // Statut à jour du paiement (relu auprès de la passerelle par le backend)
  async function checkPayment() {
    setChecking(true);
    try {
      const { data } = await api.get(`/payments/${booking.id}/status`);
      setPaymentStatus(data?.payment?.status || null);
    } catch {
      setPaymentStatus(null);
    } finally {
      setChecking(false);
    }
  }

  if (done) {
    return (
      <View style={styles.container}>
        <View style={styles.successBox}>
          <Text style={styles.successEmoji}>✅</Text>
          <Text style={typography.display}>{t('screens.reservationConfirmee')}</Text>
          <Text style={[typography.bodyMuted, { textAlign: 'center', marginTop: 8 }]}>{t('screens.reference')}{' '}{booking.reference}
            {booking.paymentMethod === 'MOBILE_MONEY'
              ? "\n" + t('screens.validezLaTransactionRecueSurVotre')
              : "\n" + t('screens.vousReglerezDirectementAuChauffeurA')}
          </Text>
          {paymentStatus && (
            <Text style={[typography.body, { textAlign: 'center', marginTop: 12 }]}>
              {paymentStatus === 'PAID' ? t('payment.paid') : paymentStatus === 'FAILED' ? t('payment.failed') : t('payment.pending')}
            </Text>
          )}
        </View>
        {booking.paymentMethod === 'MOBILE_MONEY' && paymentStatus !== 'PAID' && (
          <Pressable style={styles.secondaryBtn} onPress={checkPayment} disabled={checking}>
            {checking ? <ActivityIndicator color={colors.ocean} /> : <Text style={styles.secondaryBtnText}>{t('payment.check')}</Text>}
          </Pressable>
        )}
        <Pressable style={styles.primaryBtn} onPress={() => navigation.navigate('MyBookings')}>
          <Text style={styles.primaryBtnText}>{t('screens.voirMesReservations')}</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => navigation.navigate('Home')}>
          <Text style={styles.secondaryBtnText}>{t('screens.retourALAccueil')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={typography.display}>{t('screens.paiementMobileMoney')}</Text>
      <Text style={[typography.bodyMuted, { marginTop: 6, marginBottom: 30 }]}>{t('screens.montantAPayer')}{' '}{formatMoney(booking.totalPrice, booking.currency)}
      </Text>

      {providers === null ? (
        <ActivityIndicator color={colors.ocean} />
      ) : providers.length === 0 ? (
        <Text style={typography.bodyMuted}>{t('screens.lePaiementMobileNEstPas')}</Text>
      ) : (
        <>
          <Text style={styles.label}>{t('screens.operateur')}</Text>
          <View style={styles.providers}>
            {providers.map((p) => (
              <Pressable
                key={p.code}
                style={[styles.providerChip, provider === p.code && styles.providerChipActive]}
                onPress={() => setProvider(p.code)}
              >
                <Text style={[styles.providerText, provider === p.code && styles.providerTextActive]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          {hosted ? (
            <Text style={[typography.bodyMuted, { marginTop: 8 }]}>{t('payment.hostedHint')}</Text>
          ) : (
            <>
              <Text style={styles.label}>{t('screens.numeroMobileMoney')}</Text>
              <PhoneInput value={phone} onChange={(v) => setPhone(v)} />
            </>
          )}
        </>
      )}

      <Pressable style={[styles.primaryBtn, !providers?.length && { opacity: 0.5 }]} onPress={handlePay} disabled={loading || !providers?.length}>
        {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryBtnText}>{t('screens.payerMaintenant')}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 24, paddingTop: 90, justifyContent: 'flex-start' },
  label: { ...typography.caption, marginBottom: 8, marginTop: 12 },
  providers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  providerChip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  providerChipActive: { borderColor: colors.ocean, backgroundColor: colors.ocean },
  providerText: { color: colors.charcoal, fontWeight: '600' },
  providerTextActive: { color: colors.white },
  input: { backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: colors.line, fontSize: 15, color: colors.charcoal },
  primaryBtn: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 28 },
  primaryBtnText: { ...typography.button },
  secondaryBtn: { paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: colors.slate },
  successBox: { alignItems: 'center', marginTop: 60, marginBottom: 40 },
  successEmoji: { fontSize: 56, marginBottom: 16 },
});
