import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Pressable, TextInput, Alert, Modal } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, typography } from '../../theme/colors';
import { api } from '../../services/api';
import { DriverPricing, PricingKind } from '../../types';
import { useCountry } from '../../context/CountryContext';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';

const KINDS = (): { key: PricingKind; label: string }[] => ([
  { key: 'MINIMUM', label: i18n.t('screens.tarifMinimum') },
  { key: 'PER_TRIP', label: i18n.t('screens.parTrajet') },
  { key: 'PER_KM', label: i18n.t('screens.parKm') },
  { key: 'FULL_DAY', label: i18n.t('screens.journeeComplete') },
  { key: 'AIRPORT', label: i18n.t('screens.aeroport') },
  { key: 'HOURLY', label: i18n.t('screens.parHeure') },
  { key: 'CUSTOM', label: i18n.t('screens.autre') },
]);

export default function ProPricingScreen() {
  const { t } = useTranslation();
  const { country, capital, formatMoney, toMinor } = useCountry();
  const [rules, setRules] = useState<DriverPricing[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<PricingKind>('PER_TRIP');
  const [amount, setAmount] = useState('');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/independent-drivers/me/pricing').then(({ data }) => setRules(data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function openCreate() {
    setKind('PER_TRIP'); setAmount(''); setLabel('');
    setModalOpen(true);
  }

  async function save() {
    if (!amount) return Alert.alert(t('screens.montantRequis'), t('screens.indiquezUnMontantEn', { v0: country.currency }));
    setSaving(true);
    try {
      await api.post('/independent-drivers/me/pricing', { kind, amount: toMinor(amount) ?? 0, label: label || undefined });
      setModalOpen(false);
      await load();
    } catch (err: any) {
      Alert.alert(t('screens.erreur'), err?.response?.data?.message || t('screens.impossibleDEnregistrerCeTarif'));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(id: string) {
    Alert.alert(t('screens.supprimerCeTarif'), undefined, [
      { text: t('screens.annuler'), style: 'cancel' },
      { text: t('screens.supprimer'), style: 'destructive', onPress: async () => { await api.delete(`/independent-drivers/me/pricing/${id}`); load(); } },
    ]);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={typography.display}>{t('screens.mesTarifs')}</Text>
        <Pressable style={styles.addBtn} onPress={openCreate}>
          <Text style={styles.addBtnText}>{t('screens.ajouter')}</Text>
        </Pressable>
      </View>
      <Text style={styles.subtitle}>{t('screens.cesTarifsSontVisiblesParLes')}</Text>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.ocean} />
      ) : (
        <FlatList
          data={rules}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 20 }}
          ListEmptyComponent={<Text style={typography.bodyMuted}>{t('screens.aucunTarifPersonnalisePourLeMoment')}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={typography.h2}>{item.label || KINDS().find((k) => k.key === item.kind)?.label}</Text>
                <Text style={styles.kindTag}>{KINDS().find((k) => k.key === item.kind)?.label}</Text>
              </View>
              <Text style={styles.amount}>{formatMoney(item.amount, item.currency)}</Text>
              <Pressable style={styles.deleteBtn} onPress={() => confirmDelete(item.id)}>
                <Text style={styles.deleteBtnText}>✕</Text>
              </Pressable>
            </View>
          )}
        />
      )}

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={typography.h1}>{t('screens.nouveauTarif')}</Text>

            <Text style={styles.label}>{t('screens.typeDeTarif')}</Text>
            <View style={styles.typeGrid}>
              {KINDS().map((k) => (
                <Pressable key={k.key} style={[styles.typePill, kind === k.key && styles.typePillActive]} onPress={() => setKind(k.key)}>
                  <Text style={[styles.typePillText, kind === k.key && styles.typePillTextActive]}>{k.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>{t('screens.nomOptionnel')}</Text>
            <TextInput style={styles.input} value={label} onChangeText={setLabel} placeholder={t('screens.exTrajetAeroport', { v0: capital.name })} placeholderTextColor={colors.slate} />

            <Text style={styles.label}>{t('screens.montant')}{country.currency})</Text>
            <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="10000" placeholderTextColor={colors.slate} />

            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalOpen(false)}><Text style={styles.cancelBtnText}>{t('screens.annuler')}</Text></Pressable>
              <Pressable style={styles.saveBtn} onPress={save} disabled={saving}><Text style={styles.saveBtnText}>{saving ? '...' : t('screens.enregistrer')}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { paddingHorizontal: 20, paddingTop: 60, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subtitle: { ...typography.bodyMuted, paddingHorizontal: 20, paddingTop: 6 },
  addBtn: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 12.5 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  kindTag: { fontSize: 11, color: colors.slate, marginTop: 3 },
  amount: { fontWeight: '800', color: colors.ocean, fontSize: 14, marginRight: 10 },
  deleteBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.sandDeep, alignItems: 'center', justifyContent: 'center' },
  deleteBtnText: { color: colors.danger, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.sand, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 },
  label: { ...typography.caption, marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: colors.line, fontSize: 14, color: colors.charcoal },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typePill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  typePillActive: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  typePillText: { fontSize: 11.5, fontWeight: '700', color: colors.charcoal },
  typePillTextActive: { color: colors.white },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 24, marginBottom: 10 },
  cancelBtn: { flex: 1, borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: colors.line },
  cancelBtnText: { fontWeight: '700', color: colors.charcoal },
  saveBtn: { flex: 1, borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center', backgroundColor: colors.ocean },
  saveBtnText: { fontWeight: '700', color: colors.white },
});
