import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Alert, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useCountry } from '../../context/CountryContext';
import PhoneInput from '../../components/PhoneInput';

export default function RegisterScreen({ navigation }: any) {
  const { register } = useAuth();
  const { t } = useTranslation();
  const { country } = useCountry();
  const [phoneValid, setPhoneValid] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!firstName || !lastName || !phone || !password) {
      return Alert.alert(t('common.requiredFields'), t('common.fillAllFields'));
    }
    if (!phoneValid) {
      return Alert.alert(t('phone.invalidTitle'), t('phone.invalidBody', { dialCode: country.dialCode }));
    }
    setLoading(true);
    try {
      // Le compte est rattaché au pays choisi dans l'app
      await register({ firstName, lastName, phone, password, countryId: country.id });
    } catch (err: any) {
      Alert.alert(t('auth.registerFailed'), err?.response?.data?.message || t('common.retry'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h1}>{t('auth.registerTitle')}</Text>
      <Text style={styles.bodyMuted}>{t('auth.registerSubtitle')}</Text>

      <Text style={styles.label}>{t('auth.firstName')}</Text>
      <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="Ali" placeholderTextColor={colors.slate} />

      <Text style={styles.label}>{t('auth.lastName')}</Text>
      <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Mohamed" placeholderTextColor={colors.slate} />

      <Text style={styles.label}>{t('phone.label')}</Text>
      <PhoneInput value={phone} onChange={(v, valid) => { setPhone(v); setPhoneValid(valid); }} />

      <Text style={styles.label}>{t('auth.password')}</Text>
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry placeholderTextColor={colors.slate} />

      <Pressable style={styles.primaryBtn} onPress={handleRegister} disabled={loading}>
        <Text style={styles.primaryBtnText}>{loading ? t('auth.creating') : t('auth.createMyAccount')}</Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate('Login')}>
        <Text style={styles.link}>{t('auth.alreadyRegistered')} <Text style={{ fontWeight: '700' }}>{t('auth.login')}</Text></Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.sand, padding: 28, paddingTop: 70, paddingBottom: 60 },
  h1: { ...typography.display, marginBottom: 6 },
  bodyMuted: { ...typography.bodyMuted, marginBottom: 24 },
  label: { ...typography.caption, marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.line,
    fontSize: 15,
    color: colors.charcoal,
  },
  primaryBtn: {
    backgroundColor: colors.ocean,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 28,
  },
  primaryBtnText: { ...typography.button },
  link: { ...typography.bodyMuted, textAlign: 'center', marginTop: 20 },
});
