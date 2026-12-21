import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';

export default function ProAgencyDriverLoginScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { loginDriver } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!identifier || !password) return Alert.alert(t('screens.champsRequis'), t('screens.entrezVotreIdentifiantEtVotreMot'));
    setLoading(true);
    try {
      await loginDriver(identifier, password);
    } catch (err: any) {
      Alert.alert(t('screens.connexionImpossible'), err?.response?.data?.message || t('screens.verifiezVosIdentifiantsOuContactezVotre'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.h1}>{t('screens.chauffeurDAgence')}</Text>
      <Text style={styles.bodyMuted}>{t('screens.connectezVousAvecVotreIdentifiantProfessionnel')}</Text>

      <Text style={styles.label}>{t('screens.identifiantProfessionnel')}</Text>
      <TextInput
        style={styles.input}
        placeholder="RAHA-PA-000123"
        autoCapitalize="characters"
        value={identifier}
        onChangeText={setIdentifier}
        placeholderTextColor={colors.slate}
      />

      <Text style={styles.label}>{t('screens.motDePasse')}</Text>
      <TextInput
        style={styles.input}
        placeholder="••••••••"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        placeholderTextColor={colors.slate}
      />

      <Pressable style={styles.primaryBtn} onPress={handleLogin} disabled={loading}>
        <Text style={styles.primaryBtnText}>{loading ? t('screens.connexion') : t('screens.seConnecter')}</Text>
      </Pressable>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>{t('screens.pasEncoreDeCompteVotreAgence')}</Text>
      </View>

      <Pressable onPress={() => navigation.goBack()}>
        <Text style={styles.link}>{t('screens.retour')}</Text>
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
  infoBox: { backgroundColor: colors.sandDeep, borderRadius: radius.md, padding: 14, marginTop: 20 },
  infoText: { fontSize: 12, color: colors.slate, lineHeight: 17 },
  link: { ...typography.bodyMuted, textAlign: 'center', marginTop: 20 },
});
