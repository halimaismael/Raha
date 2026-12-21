import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useCountry } from '../../context/CountryContext';
import { useTranslation } from 'react-i18next';

export default function ProIndependentAuthScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { country } = useCountry();
  const { loginIndependentDriver, registerIndependentDriver } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  // En connexion : numéro de téléphone OU identifiant professionnel RAHA-CH-xxxxxx.
  // En inscription : uniquement le numéro de téléphone.
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [zones, setZones] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!identifier || !password) return Alert.alert(t('screens.champsRequis'), t('screens.entrezVotreIdentifiantEtVotreMot'));
    setLoading(true);
    try {
      await loginIndependentDriver(identifier, password);
    } catch (err: any) {
      Alert.alert(t('screens.connexionImpossible'), err?.response?.data?.message || t('screens.verifiezVosIdentifiants'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister() {
    if (!firstName || !lastName || !identifier || !password) {
      return Alert.alert(t('screens.champsRequis'), t('screens.merciDeRemplirTousLesChamps'));
    }
    setLoading(true);
    try {
      await registerIndependentDriver({
        firstName, lastName, phone: identifier, password,
        countryId: country.id,
        zones: zones ? zones.split(',').map((z) => z.trim()).filter(Boolean) : [],
      });
      Alert.alert(
        t('screens.inscriptionRecue'),
        t('screens.votreDossierVaEtreVerifiePar'),
        [{ text: t('screens.meConnecter'), onPress: () => { setPassword(''); setMode('login'); } }]
      );
    } catch (err: any) {
      Alert.alert(t('screens.inscriptionImpossible'), err?.response?.data?.message || t('screens.reessayez'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.h1}>{t('screens.chauffeurIndependant')}</Text>
        <Text style={styles.bodyMuted}>
          {mode === 'login' ? t('screens.connectezVousAVotreEspaceProfessionnel') : t('screens.creezVotreCompteVotreDossierSera')}
        </Text>

        <View style={styles.tabs}>
          <Pressable style={[styles.tab, mode === 'login' && styles.tabActive]} onPress={() => setMode('login')}>
            <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>{t('screens.seConnecter')}</Text>
          </Pressable>
          <Pressable style={[styles.tab, mode === 'register' && styles.tabActive]} onPress={() => setMode('register')}>
            <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>{t('screens.creerUnCompte')}</Text>
          </Pressable>
        </View>

        {mode === 'register' && (
          <>
            <Text style={styles.label}>{t('screens.prenom')}</Text>
            <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="Ali" placeholderTextColor={colors.slate} />
            <Text style={styles.label}>{t('screens.nom')}</Text>
            <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Mohamed" placeholderTextColor={colors.slate} />
          </>
        )}

        <Text style={styles.label}>{mode === 'login' ? t('screens.identifiantProfessionnelRahaChXxxxxxOu') : t('screens.numeroDeTelephone')}</Text>
        <TextInput
          style={styles.input}
          value={identifier}
          onChangeText={setIdentifier}
          placeholder={mode === 'login' ? t('screens.rahaCh000123Ou', { v0: country.dialCode }) : `${country.dialCode} …`}
          keyboardType={mode === 'login' ? 'default' : 'phone-pad'}
          autoCapitalize="characters"
          placeholderTextColor={colors.slate}
        />
        {mode === 'login' && (
          <Text style={styles.hint}>{t('screens.uneFoisVotreDossierValideSeul')}</Text>
        )}

        <Text style={styles.label}>{t('screens.motDePasse')}</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry placeholderTextColor={colors.slate} />

        {mode === 'register' && (
          <>
            <Text style={styles.label}>{t('screens.zonesDesserviesSepareesParDesVirgules')}</Text>
            <TextInput style={styles.input} value={zones} onChangeText={setZones} placeholder={country.cities.slice(0, 2).map((c) => c.name).join(', ')} placeholderTextColor={colors.slate} />
          </>
        )}

        <Pressable style={styles.primaryBtn} onPress={mode === 'login' ? handleLogin : handleRegister} disabled={loading}>
          <Text style={styles.primaryBtnText}>
            {loading ? t('screens.veuillezPatienter') : mode === 'login' ? t('screens.seConnecter') : t('screens.creerMonCompteProfessionnel')}
          </Text>
        </Pressable>

        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.link}>{t('screens.retour')}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 28, paddingTop: 70 },
  h1: { ...typography.display, marginBottom: 6 },
  bodyMuted: { ...typography.bodyMuted, marginBottom: 20 },
  tabs: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.pill, padding: 4, marginBottom: 20, borderWidth: 1, borderColor: colors.line },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.ocean },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.slate },
  tabTextActive: { color: colors.white },
  label: { ...typography.caption, marginBottom: 6, marginTop: 14 },
  hint: { fontSize: 11.5, color: colors.slate, marginTop: 6, lineHeight: 15 },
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
