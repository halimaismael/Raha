import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, FlatList, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../theme/colors';
import { useCountry } from '../context/CountryContext';
import { CountrySummary } from '../types';
import { toE164 } from '../utils/phone';

// Saisie d'un numéro de téléphone avec sélecteur d'indicatif (+269, +243...).
// L'indicatif par défaut est celui du pays choisi dans l'app. `onChange`
// reçoit le numéro au format international E.164 (ex : +2693212345), ou
// la saisie brute tant qu'elle n'est pas un numéro valide.
export default function PhoneInput({
  value,
  onChange,
  placeholder,
  style,
}: {
  value: string;
  onChange: (e164OrRaw: string, valid: boolean) => void;
  placeholder?: string;
  style?: any;
}) {
  const { t } = useTranslation();
  const { country, countries, loadCountries } = useCountry();
  const [dial, setDial] = useState<Pick<CountrySummary, 'id' | 'dialCode' | 'flag' | 'name'>>(country);
  const [local, setLocal] = useState('');
  const [open, setOpen] = useState(false);

  // Valeur initiale déjà au format international : on l'affiche telle quelle
  useEffect(() => {
    if (value && !local) setLocal(value.startsWith(dial.dialCode) ? value.slice(dial.dialCode.length) : value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setDial(country); }, [country.id]);

  function emit(nextLocal: string, nextDial = dial) {
    const raw = nextLocal.trim().startsWith('+') || nextLocal.trim().startsWith('00')
      ? nextLocal.trim()
      : `${nextDial.dialCode}${nextLocal.replace(/^0+/, '')}`;
    const e164 = toE164(raw, nextDial.id);
    onChange(e164 || nextLocal, !!e164);
  }

  const list = useMemo(() => (countries.length ? countries : [country]), [countries, country]);

  return (
    <View style={[styles.row, style]}>
      <Pressable
        style={styles.dialBtn}
        onPress={() => { setOpen(true); if (!countries.length) loadCountries().catch(() => {}); }}
        accessibilityLabel={t('phone.chooseDialCode')}
      >
        <Text style={styles.dialText}>{dial.flag} {dial.dialCode} ▾</Text>
      </Pressable>
      <TextInput
        style={styles.input}
        value={local}
        onChangeText={(v) => { setLocal(v); emit(v); }}
        placeholder={placeholder || '3XX XX XX'}
        keyboardType="phone-pad"
        placeholderTextColor={colors.slate}
      />

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <Text style={typography.h1}>{t('phone.chooseDialCode')}</Text>
          <FlatList
            data={list}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <Pressable
                style={styles.item}
                onPress={() => { setDial(item); setOpen(false); emit(local, item); }}
              >
                <Text style={styles.itemFlag}>{item.flag}</Text>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemDial}>{item.dialCode}</Text>
              </Pressable>
            )}
          />
          <Pressable style={styles.close} onPress={() => setOpen(false)}>
            <Text style={styles.closeText}>{t('common.cancel')}</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  dialBtn: {
    backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 12, justifyContent: 'center',
    borderWidth: 1, borderColor: colors.line,
  },
  dialText: { fontSize: 15, color: colors.charcoal, fontWeight: '600' },
  input: {
    flex: 1, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderColor: colors.line, fontSize: 15, color: colors.charcoal,
  },
  modal: { flex: 1, backgroundColor: colors.sand, paddingTop: 60, paddingHorizontal: 20 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  itemFlag: { fontSize: 22, marginRight: 12 },
  itemName: { ...typography.body, flex: 1 },
  itemDial: { ...typography.bodyMuted },
  close: { alignItems: 'center', paddingVertical: 18 },
  closeText: { color: colors.ocean, fontWeight: '700', fontSize: 15 },
});
