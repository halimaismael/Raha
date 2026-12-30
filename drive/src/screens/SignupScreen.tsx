import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Alert, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, radius } from '../theme';
import { Button, Field, Header, Stepper } from '../components/ui';
import { api, apiError, COUNTRY_KEY } from '../services/api';
import { chooseImage } from '../services/media';
import { useAuth, Application } from '../context/AuthContext';

// Candidature en 6 étapes : 1 informations, 2 véhicule, 3 documents, 4 option,
// 5 vérification, 6 envoi. Le compte est créé à la fin de l'étape 1 ; chaque
// étape suivante est enregistrée sur le serveur (on peut reprendre plus tard).
const DOCS: { kind: string; label: string; icon: any; optional?: boolean }[] = [
  { kind: 'ID', label: 'Pièce d\'identité\n(recto-verso)', icon: 'card-outline' },
  { kind: 'LICENSE', label: 'Permis de conduire', icon: 'id-card-outline' },
  { kind: 'REGISTRATION', label: 'Carte grise', icon: 'document-text-outline' },
  { kind: 'INSURANCE', label: 'Assurance véhicule', icon: 'shield-checkmark-outline' },
  { kind: 'INSPECTION', label: 'Contrôle technique\n(si applicable)', icon: 'construct-outline', optional: true },
];

function fmtBirth(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
}
function birthToIso(v: string): string | null {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== +m[1] ? null : d.toISOString();
}
function isoToBirth(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

export default function SignupScreen({ route, navigation }: any) {
  const { token, driver, application, setSession, setApplication, refresh } = useAuth();
  const program: 'DRIVE' | 'ELLES' = route.params?.program === 'ELLES' ? 'ELLES' : (application?.program || 'DRIVE');
  const [step, setStep] = useState<number>(token ? Math.max(2, Math.min(5, application?.step || 2)) : 1);
  const [busy, setBusy] = useState(false);

  // Étape 1
  const [countries, setCountries] = useState<{ id: string; name: string; flag: string; dialCode: string }[]>([]);
  const [country, setCountry] = useState<{ id: string; name: string; flag: string; dialCode: string }>({ id: 'KM', name: 'Comores', flag: '🇰🇲', dialCode: '+269' });
  const [pickCountry, setPickCountry] = useState(false);
  const [fullName, setFullName] = useState(driver ? `${driver.firstName} ${driver.lastName}` : '');
  const [phone, setPhone] = useState(driver?.phone || '');
  const [email, setEmail] = useState(driver?.email || '');
  const [birth, setBirth] = useState(isoToBirth(application?.birthDate));
  const [address, setAddress] = useState(application?.address || '');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<string | null>(driver?.photoUrl || null);
  // Étape 2
  const v = application?.vehicle;
  const [vType, setVType] = useState<'TAXI' | 'VOITURE'>(v?.type || 'VOITURE');
  const [brand, setBrand] = useState(v?.brand || '');
  const [model, setModel] = useState(v?.model || '');
  const [year, setYear] = useState(v?.year ? String(v.year) : '');
  const [plate, setPlate] = useState(v?.plate || '');
  const [color, setColor] = useState(v?.color || '');
  // Étape 5
  const [terms, setTerms] = useState(!!application?.acceptedTerms);

  useEffect(() => {
    api.get('/countries').then(({ data }) => {
      if (Array.isArray(data)) setCountries(data.map((c: any) => ({ id: c.id, name: c.name, flag: c.flag, dialCode: c.dialCode })));
    }).catch(() => {});
  }, []);

  function applyCountry(c: typeof country) {
    setCountry(c); setPickCountry(false);
    if (!phone || /^\+\d{1,4}\s?$/.test(phone) || countries.some((x) => phone.trim() === x.dialCode)) setPhone(`${c.dialCode} `);
  }
  useEffect(() => { if (!phone) setPhone(`${country.dialCode} `); }, []); // eslint-disable-line

  const docOf = (k: string) => application?.documents.find((d) => d.kind === k);

  async function saveApp(body: any): Promise<Application | null> {
    try {
      const { data } = await api.put('/drive/application', body);
      setApplication(data);
      return data;
    } catch (e) { Alert.alert('Raha Drive', apiError(e)); return null; }
  }

  async function next() {
    setBusy(true);
    try {
      if (step === 1) {
        if (fullName.trim().split(/\s+/).length < 2) return Alert.alert('Raha Drive', 'Indiquez votre nom complet (prénom et nom).');
        if (phone.replace(/\D/g, '').length < 7) return Alert.alert('Raha Drive', 'Indiquez votre numéro de téléphone.');
        const iso = birthToIso(birth);
        if (!iso) return Alert.alert('Raha Drive', 'Date de naissance invalide (JJ/MM/AAAA).');
        if (!address.trim()) return Alert.alert('Raha Drive', 'Indiquez votre adresse complète.');
        if (!email.trim()) return Alert.alert('Raha Drive', 'Indiquez votre adresse e-mail.');
        if (token) {
          const a = await saveApp({ personal: { fullName, email, birthDate: iso, address, photo }, step: 2 });
          if (a) setStep(2);
        } else {
          if (password.length < 6) return Alert.alert('Raha Drive', 'Choisissez un mot de passe de 6 caractères minimum.');
          await AsyncStorage.setItem(COUNTRY_KEY, country.id);
          const { data } = await api.post('/drive/register', { fullName, phone, email, birthDate: iso, address, password, photo, countryId: country.id, program });
          await setSession(data.token, data.driver, data.application);
          setStep(2);
        }
      } else if (step === 2) {
        if (!brand.trim() || !model.trim() || !year.trim() || !plate.trim()) return Alert.alert('Raha Drive', 'Renseignez la marque, le modèle, l\'année et l\'immatriculation.');
        const y = parseInt(year, 10);
        if (!(y >= 1990 && y <= new Date().getFullYear() + 1)) return Alert.alert('Raha Drive', 'Année du véhicule invalide.');
        const a = await saveApp({ vehicle: { type: vType, brand, model, year: y, plate, color }, step: 3 });
        if (a) setStep(3);
      } else if (step === 3) {
        const missing = DOCS.filter((d) => !d.optional && !docOf(d.kind));
        if (missing.length) return Alert.alert('Documents', `Il manque : ${missing.map((m) => m.label.replace('\n', ' ')).join(', ')}.`);
        const a = await saveApp({ step: 4 });
        if (a) setStep(4);
      } else if (step === 4) {
        const a = await saveApp({ step: 5 });
        if (a) setStep(5);
      } else if (step === 5) {
        if (!terms) return Alert.alert('Raha Drive', "Acceptez les conditions d'utilisation pour continuer.");
        await saveApp({ acceptedTerms: true });
        const { data } = await api.post('/drive/application/submit');
        setApplication(data);
        setStep(6);
      }
    } catch (e) { Alert.alert('Raha Drive', apiError(e)); } finally { setBusy(false); }
  }

  async function upload(kind: string) {
    chooseImage(async (file) => {
      setBusy(true);
      try {
        const { data } = await api.put(`/drive/application/documents/${kind}`, { file });
        setApplication(data);
      } catch (e) { Alert.alert('Document', apiError(e, "Le document n'a pas pu être envoyé. Réessayez.")); } finally { setBusy(false); }
    });
  }

  function back() {
    if (step === 1 || step === 6) navigation.goBack();
    else if (step === 2 && token) { if (navigation.canGoBack()) navigation.goBack(); }
    else setStep(step - 1);
  }

  if (step === 6) {
    return (
      <View style={[s.container, { alignItems: 'center', justifyContent: 'center', padding: 28 }]}>
        <View style={s.bigIcon}><Ionicons name="document-text" size={54} color={colors.primary} /><View style={s.bigCheck}><Ionicons name="checkmark" size={20} color="#fff" /></View></View>
        <Text style={s.doneTitle}>Demande envoyée !</Text>
        <Text style={s.doneSub}>Votre dossier est en cours de vérification par notre équipe. Vous serez notifié dès qu'il y a une mise à jour.</Text>
        <View style={s.delay}><Ionicons name="time-outline" size={26} color={colors.primary} /><View><Text style={s.delayLabel}>Délai estimé</Text><Text style={s.delayVal}>24 à 72 h</Text></View></View>
        <View style={{ alignSelf: 'stretch', marginTop: 24 }}><Button label="Suivre ma demande" onPress={() => { refresh(); navigation.reset({ index: 0, routes: [{ name: 'Tracking' }] }); }} /></View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header onBack={back} right={<Stepper step={step} />} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        {step === 1 && (
          <>
            <Text style={s.h1}>Informations personnelles</Text>
            <Text style={s.sub}>Veuillez renseigner vos informations</Text>
            {!token && (
              <Pressable style={s.countryBtn} onPress={() => setPickCountry(true)}>
                <Text style={{ fontSize: 22 }}>{country.flag}</Text>
                <Text style={s.countryText}>{country.name} ({country.dialCode})</Text>
                <Ionicons name="chevron-down" size={18} color={colors.muted} />
              </Pressable>
            )}
            <Field icon="person-outline" label="Nom complet *" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
            <Field icon="call-outline" label="Téléphone *" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!token} />
            <Field icon="mail-outline" label="Email *" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Field icon="calendar-outline" label="Date de naissance * (JJ/MM/AAAA)" value={birth} onChangeText={(t) => setBirth(fmtBirth(t))} keyboardType="number-pad" maxLength={10} />
            <Field icon="location-outline" label="Adresse complète *" value={address} onChangeText={setAddress} />
            {!token && <Field icon="lock-closed-outline" label="Mot de passe * (6 caractères minimum)" value={password} onChangeText={setPassword} secureTextEntry />}
            <View style={s.photoRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.photoTitle}>Photo de profil</Text>
                <Text style={s.photoSub}>Ajoutez une photo claire de votre visage</Text>
              </View>
              <Pressable onPress={() => chooseImage(setPhoto, 500, 0.5)} style={s.photoBox}>
                {photo ? <Image source={{ uri: photo }} style={s.photo} /> : <Ionicons name="person" size={44} color={colors.primary} />}
                <View style={s.camBadge}><Ionicons name="camera" size={14} color="#fff" /></View>
              </Pressable>
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={s.h1}>Informations sur le véhicule</Text>
            <Text style={s.sub}>Détails de votre véhicule</Text>
            <View style={s.optionOn}><Ionicons name="car-sport" size={20} color="#fff" /><Text style={s.optionOnText}>J'ai mon propre véhicule</Text></View>
            <Image source={require('../../assets/hero-car.png')} style={s.vCar} resizeMode="contain" />
            <View style={s.typeRow}>
              {(['VOITURE', 'TAXI'] as const).map((t) => (
                <Pressable key={t} style={[s.typeChip, vType === t && s.typeChipOn]} onPress={() => setVType(t)}>
                  <Text style={[s.typeText, vType === t && { color: '#fff' }]}>{t === 'VOITURE' ? 'Voiture' : 'Taxi'}</Text>
                </Pressable>
              ))}
            </View>
            <Field icon="car-outline" label="Marque *" value={brand} onChangeText={setBrand} />
            <Field icon="pricetag-outline" label="Modèle *" value={model} onChangeText={setModel} />
            <Field icon="calendar-outline" label="Année *" value={year} onChangeText={(t) => setYear(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} />
            <Field icon="reader-outline" label="Immatriculation *" value={plate} onChangeText={setPlate} autoCapitalize="characters" />
            <Field icon="color-palette-outline" label="Couleur" value={color} onChangeText={setColor} />
          </>
        )}

        {step === 3 && (
          <>
            <Text style={s.h1}>Documents requis</Text>
            <Text style={s.sub}>Téléchargez les documents demandés</Text>
            <View style={s.docGrid}>
              {DOCS.map((d) => {
                const doc = docOf(d.kind);
                return (
                  <Pressable key={d.kind} style={[s.docCard, doc && { borderColor: doc.status === 'REJECTED' ? colors.danger : colors.success }]} onPress={() => upload(d.kind)} disabled={busy}>
                    <View style={s.docIcon}><Ionicons name={doc ? 'checkmark-circle' : d.icon} size={26} color={doc ? colors.success : colors.primary} /></View>
                    <Text style={s.docLabel}>{d.label}</Text>
                    <View style={s.docBtn}>
                      <Ionicons name={doc ? 'refresh' : 'cloud-upload-outline'} size={16} color={colors.primary} />
                      <Text style={s.docBtnText}>{doc ? 'Remplacer' : 'Télécharger'}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <Text style={s.h1}>Choisissez votre option</Text>
            <Text style={s.sub}>Vous souhaitez :</Text>
            <View style={s.optCard}>
              <Image source={require('../../assets/hero-car.png')} style={s.optCar} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={s.optTitle}>Utiliser mon véhicule</Text>
                <Text style={s.optSub}>Votre véhicule personnel</Text>
              </View>
              <View style={s.optCheck}><Ionicons name="checkmark" size={16} color="#fff" /></View>
            </View>
            <View style={s.note}><Ionicons name="information-circle" size={22} color={colors.primary} /><Text style={s.noteText}>Votre véhicule doit être en bon état, assuré et conforme aux normes de votre pays.</Text></View>
          </>
        )}

        {step === 5 && (
          <>
            <Text style={s.h1}>Vérifiez vos informations</Text>
            <Text style={s.sub}>Veuillez confirmer votre dossier</Text>
            <View style={s.sumCard}>
              <View style={s.sumHead}><Text style={s.sumTitle}>Informations personnelles</Text><Pressable onPress={() => setStep(1)}><Ionicons name="pencil" size={18} color={colors.primary} /></Pressable></View>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={s.sumAvatar}>{photo ? <Image source={{ uri: photo }} style={{ width: 52, height: 52 }} /> : <Ionicons name="person" size={26} color={colors.primary} />}</View>
                <View style={{ flex: 1 }}><Text style={s.sumName}>{fullName}</Text><Text style={s.sumLine}>{phone}</Text></View>
              </View>
            </View>
            <View style={s.sumCard}>
              <View style={s.sumHead}><Text style={s.sumTitle}>Véhicule</Text><Pressable onPress={() => setStep(2)}><Ionicons name="pencil" size={18} color={colors.primary} /></Pressable></View>
              <Text style={s.sumName}>{brand} {model} · {year}</Text>
              <Text style={s.sumLine}>{plate.toUpperCase()}{color ? ` · ${color}` : ''}</Text>
            </View>
            <View style={s.sumCard}>
              <View style={s.sumHead}><Text style={s.sumTitle}>Documents</Text><Pressable onPress={() => setStep(3)}><Ionicons name="pencil" size={18} color={colors.primary} /></Pressable></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="checkmark-circle" size={20} color={colors.success} /><Text style={s.sumLine}>{application?.documents.length || 0} fichiers ajoutés</Text></View>
            </View>
            <Pressable style={s.termsRow} onPress={() => setTerms(!terms)}>
              <View style={[s.checkbox, terms && { backgroundColor: colors.primary, borderColor: colors.primary }]}>{terms && <Ionicons name="checkmark" size={15} color="#fff" />}</View>
              <Text style={s.termsText}>J'accepte les <Text style={s.termsLink} onPress={() => navigation.navigate('Terms')}>conditions d'utilisation</Text> et la politique de confidentialité</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <View style={s.footer}>
        <Button label={step === 5 ? 'Soumettre ma demande' : 'Suivant'} onPress={next} busy={busy} />
      </View>

      <Modal visible={pickCountry} transparent animationType="slide" onRequestClose={() => setPickCountry(false)}>
        <Pressable style={s.modalBg} onPress={() => setPickCountry(false)}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>Votre pays</Text>
            <ScrollView>
              {(countries.length ? countries : [country]).map((c) => (
                <Pressable key={c.id} style={s.modalRow} onPress={() => applyCountry(c)}>
                  <Text style={{ fontSize: 22 }}>{c.flag}</Text>
                  <Text style={s.modalText}>{c.name}</Text>
                  <Text style={s.modalDial}>{c.dialCode}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 26, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 15, color: colors.muted, marginTop: 4, marginBottom: 18 },
  countryBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, height: 56, marginBottom: 12 },
  countryText: { flex: 1, fontSize: 16, color: colors.ink },
  photoRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginTop: 4 },
  photoTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  photoSub: { fontSize: 13, color: colors.muted, marginTop: 3 },
  photoBox: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 84, height: 84, borderRadius: 42 },
  camBadge: { position: 'absolute', right: 0, bottom: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
  optionOn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: 14 },
  optionOnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  vCar: { width: '100%', height: 150, marginVertical: 8 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  typeChip: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  typeChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeText: { fontWeight: '800', color: colors.ink },
  docGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  docCard: { width: '47.5%', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, padding: 14, alignItems: 'center', gap: 8 },
  docIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  docLabel: { fontSize: 14, fontWeight: '700', color: colors.ink, textAlign: 'center', minHeight: 38 },
  docBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  docBtnText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  optCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.primary, padding: 16 },
  optCar: { width: 90, height: 70 },
  optTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  optSub: { fontSize: 14, color: colors.muted, marginTop: 3 },
  optCheck: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 10, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 14, marginTop: 16, alignItems: 'center' },
  noteText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 20 },
  sumCard: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12 },
  sumHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  sumTitle: { fontWeight: '800', color: colors.ink, fontSize: 15.5 },
  sumAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  sumName: { fontSize: 16, fontWeight: '800', color: colors.ink },
  sumLine: { fontSize: 14, color: colors.muted, marginTop: 2 },
  termsRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 8 },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  termsText: { flex: 1, fontSize: 14.5, color: colors.ink, lineHeight: 21 },
  termsLink: { color: colors.primary, textDecorationLine: 'underline' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, paddingBottom: 28, backgroundColor: colors.bg },
  bigIcon: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bigCheck: { position: 'absolute', right: 6, bottom: 6, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  doneTitle: { fontSize: 27, fontWeight: '800', color: colors.ink, marginTop: 22 },
  doneSub: { fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 10, lineHeight: 23 },
  delay: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: 24, paddingVertical: 14, marginTop: 22 },
  delayLabel: { color: colors.muted, fontSize: 13 },
  delayVal: { color: colors.ink, fontSize: 19, fontWeight: '800' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, maxHeight: '70%' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  modalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  modalText: { flex: 1, fontSize: 16, color: colors.ink },
  modalDial: { color: colors.muted, fontWeight: '700' },
});
