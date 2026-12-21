import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import PhoneInput from '../../components/PhoneInput';

export default function LoginScreen({ navigation }: any) {
  const { login } = useAuth();
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!phone || !password) return Alert.alert(t('common.requiredFields'), t('auth.enterPhonePassword'));
    setLoading(true);
    try {
      await login(phone, password);
    } catch (err: any) {
      Alert.alert(t('auth.loginFailed'), err?.response?.data?.message || t('auth.checkCredentials'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.h1}>{t('auth.loginTitle')}</Text>
      <Text style={styles.bodyMuted}>{t('auth.loginSubtitle')}</Text>

      <Text style={styles.label}>{t('phone.label')}</Text>
      {/* Indicatif du pays choisi par défaut, modifiable ; envoyé au format E.164 */}
      <PhoneInput value={phone} onChange={(v) => setPhone(v)} />

      <Text style={styles.label}>{t('auth.password')}</Text>
      <TextInput
        style={styles.input}
        placeholder="••••••••"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        placeholderTextColor={colors.slate}
      />

      <Pressable style={styles.primaryBtn} onPress={handleLogin} disabled={loading}>
        <Text style={styles.primaryBtnText}>{loading ? t('auth.loggingIn') : t('auth.login')}</Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate('Register')}>
        <Text style={styles.link}>{t('auth.noAccount')} <Text style={{ fontWeight: '700' }}>{t('auth.signUp')}</Text></Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 28, paddingTop: 80 },
  h1: { ...typography.display, marginBottom: 6 },
  bodyMuted: { ...typography.bodyMuted, marginBottom: 32 },
  label: { ...typography.caption, marginBottom: 6, marginTop: 16 },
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
    marginTop: 32,
  },
  primaryBtnText: { ...typography.button },
  link: { ...typography.bodyMuted, textAlign: 'center', marginTop: 20 },
});
