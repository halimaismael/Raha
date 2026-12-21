import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { CountrySummary } from '../../types';
import { deviceRegion } from '../../i18n';

// Choix du pays : au premier lancement (avant toute connexion), et depuis
// le profil ("Changer de pays"). Le pays est suggéré à partir de la langue
// du téléphone (ex : fr-KM -> Comores), ou détecté par GPS à la demande.
export default function CountrySelectScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { country, loadCountries, selectCountry, needsSelection } = useCountry();
  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(needsSelection ? null : country.id);
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError(false);
    try {
      const list = await loadCountries();
      setCountries(list);
      // Suggestion à partir de la langue / région du téléphone
      const region = deviceRegion();
      if (!selected && region && list.some((c) => c.id === region)) setSelected(region);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function detectByGps() {
    setDetecting(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('permission');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const [place] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      const iso = place?.isoCountryCode?.toUpperCase();
      if (!iso) throw new Error('unknown');
      if (!countries.some((c) => c.id === iso)) {
        Alert.alert(t('country.notAvailableTitle'), t('country.notAvailableBody', { country: place?.country || iso }));
        return;
      }
      setSelected(iso);
    } catch {
      Alert.alert(t('country.detectFailedTitle'), t('country.detectFailedBody'));
    } finally {
      setDetecting(false);
    }
  }

  async function confirm() {
    if (!selected) return;
    setSaving(true);
    try {
      await selectCountry(selected);
      if (navigation?.canGoBack?.()) navigation.goBack();
    } catch {
      Alert.alert(t('country.detectFailedTitle'), t('country.loadError'));
    } finally {
      setSaving(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? countries.filter((c) => c.name.toLowerCase().includes(q) || c.nameEn.toLowerCase().includes(q) || c.id.toLowerCase() === q)
      : countries;
    // Pays suggéré en tête de liste
    return selected ? [...list.filter((c) => c.id === selected), ...list.filter((c) => c.id !== selected)] : list;
  }, [countries, query, selected]);

  const displayName = (c: CountrySummary) => (i18n.language === 'fr' ? c.name : c.nameEn);

  return (
    <View style={styles.container}>
      {!needsSelection && (
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.back}>{t('common.back')}</Text>
        </Pressable>
      )}
      <Text style={styles.title}>{needsSelection ? t('country.title') : t('country.changeTitle')}</Text>
      <Text style={styles.subtitle}>{t('country.subtitle')}</Text>

      <Pressable style={styles.detectBtn} onPress={detectByGps} disabled={detecting || loading}>
        <Text style={styles.detectText}>{detecting ? t('country.detecting') : t('country.detect')}</Text>
      </Pressable>

      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder={t('country.searchPlaceholder')}
        placeholderTextColor={colors.slate}
      />

      {loading ? (
        <ActivityIndicator style={{ marginTop: 30 }} color={colors.ocean} />
      ) : error ? (
        <Pressable onPress={load} style={{ marginTop: 30 }}>
          <Text style={styles.error}>{t('country.loadError')}</Text>
          <Text style={styles.retry}>{t('common.retry')}</Text>
        </Pressable>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          style={{ flex: 1 }}
          renderItem={({ item }) => {
            const active = item.id === selected;
            return (
              <Pressable style={[styles.item, active && styles.itemActive]} onPress={() => setSelected(item.id)}>
                <Text style={styles.flag}>{item.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{displayName(item)}</Text>
                  <Text style={styles.meta}>{item.currency} · {item.dialCode}</Text>
                </View>
                {active && <Text style={styles.check}>✓</Text>}
              </Pressable>
            );
          }}
        />
      )}

      <Pressable style={[styles.cta, !selected && { opacity: 0.5 }]} onPress={confirm} disabled={!selected || saving}>
        <Text style={styles.ctaText}>{saving ? t('common.loading') : t('country.continue')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, paddingTop: 60, paddingHorizontal: 20, paddingBottom: 24 },
  back: { color: colors.ocean, fontWeight: '700', marginBottom: 12 },
  title: { ...typography.display, marginBottom: 6 },
  subtitle: { ...typography.bodyMuted, marginBottom: 16 },
  detectBtn: {
    borderWidth: 1.5, borderColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 12, alignItems: 'center', marginBottom: 12,
  },
  detectText: { color: colors.ocean, fontWeight: '700' },
  search: {
    backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 1, borderColor: colors.line, fontSize: 15, color: colors.charcoal, marginBottom: 8,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12,
    borderRadius: radius.md, marginBottom: 4,
  },
  itemActive: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ocean },
  flag: { fontSize: 26, marginRight: 12 },
  name: { ...typography.body, fontWeight: '600' },
  meta: { ...typography.caption },
  check: { color: colors.ocean, fontSize: 18, fontWeight: '800' },
  error: { ...typography.bodyMuted, textAlign: 'center' },
  retry: { color: colors.ocean, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  cta: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 12 },
  ctaText: { ...typography.button },
});
