import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { colors } from '../theme';
import { Button, Field, Header, Logo } from '../components/ui';
import { api, apiError } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginScreen({ navigation }: any) {
  const { setSession } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!identifier.trim() || !password) return Alert.alert('Raha Drive', 'Saisissez votre identifiant et votre mot de passe.');
    setBusy(true);
    try {
      const { data } = await api.post('/drive/login', { identifier: identifier.trim(), password });
      await setSession(data.token, data.driver, data.application);
    } catch (e) { Alert.alert('Connexion', apiError(e)); } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginVertical: 18 }}><Logo size={28} /></View>
        <Text style={s.title}>Connexion chauffeur</Text>
        <Text style={s.sub}>Avec votre téléphone (ex. +269 …) ou votre identifiant RAHA-CH-…</Text>
        <Field icon="person-outline" label="Téléphone ou identifiant" value={identifier} onChangeText={setIdentifier} autoCapitalize="none" />
        <Field icon="lock-closed-outline" label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry />
        <View style={{ marginTop: 10 }}><Button label="Se connecter" onPress={submit} busy={busy} /></View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  sub: { fontSize: 14.5, color: colors.muted, marginBottom: 18, lineHeight: 20 },
});
