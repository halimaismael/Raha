import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, ScrollView, ActivityIndicator, Image, Alert } from 'react-native';
import { colors, radius, typography } from '../../theme/colors';
import { api } from '../../services/api';
import { pickPhotoFromDevice } from '../../utils/imagePicker';
import PhoneInput from '../../components/PhoneInput';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';

const TIME_SLOTS = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];
const DAY_NAMES = () => i18n.t('calendar.daysShort', { returnObjects: true }) as string[];
const MONTH_SHORT = () => i18n.t('calendar.monthsShort', { returnObjects: true }) as string[];

function buildNextDays(count: number) {
  const days: Date[] = [];
  const today = new Date();
  for (let i = 1; i <= count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
}

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export default function MwanaAppointmentScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { title, duration, durationLabel, numberOfPeople, childrenNames, tripsPerDay, city } = route.params || {};

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [documents, setDocuments] = useState<string[]>([]);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  const nextDays = useMemo(() => buildNextDays(14), []);

  async function handleAddDocument() {
    const photo = await pickPhotoFromDevice();
    if (photo) setDocuments((docs) => [...docs, photo]);
  }

  function handleRemoveDocument(index: number) {
    Alert.alert(t('screens.retirerCeJustificatif'), undefined, [
      { text: t('screens.annuler'), style: 'cancel' },
      { text: t('screens.retirer'), style: 'destructive', onPress: () => setDocuments((docs) => docs.filter((_, i) => i !== index)) },
    ]);
  }

  async function handleConfirm() {
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setError(t('screens.merciDeRenseignerVotreNomPrenom'));
      return;
    }
    if (!isValidEmail(email)) {
      setError(t('screens.merciDeRenseignerUneAdresseEmail'));
      return;
    }
    if (documents.length === 0) {
      setError(t('screens.merciDeJoindreAuMoinsUn'));
      return;
    }
    if (!selectedDay || !selectedTime) {
      setError(t('screens.merciDeChoisirUnJourEt'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const [h, m] = selectedTime.split(':').map(Number);
      const appointmentDate = new Date(selectedDay);
      appointmentDate.setHours(h, m, 0, 0);

      const { data } = await api.post('/mwana-requests', {
        duration,
        numberOfPeople,
        childrenNames,
        tripsPerDay,
        city,
        contactFirstName: firstName.trim(),
        contactLastName: lastName.trim(),
        contactEmail: email.trim(),
        contactPhone: phone.trim(),
        documents,
        appointmentDate: appointmentDate.toISOString(),
      });
      setReference(data?.reference || null);
    } catch (err: any) {
      setError(err?.response?.data?.message || t('screens.envoiImpossiblePourLeMomentReessayez'));
    } finally {
      setLoading(false);
    }
  }

  if (reference && selectedDay && selectedTime) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 60 }}>
        <View style={styles.successBadge}><Text style={{ fontSize: 30 }}>✅</Text></View>
        <Text style={typography.display}>{t('screens.rendezVousConfirme')}</Text>
        <Text style={styles.successText}>{t('screens.votreDemande')}{' '}{reference}{' '}{t('screens.pour')}{' '}{title || 'Maya Mwana'}{' '}{t('screens.aBienEteEnregistreePresentezVous')}</Text>

        <View style={styles.recapCard}>
          <Text style={styles.recapTitle}>{t('screens.recapitulatifDuRendezVous')}</Text>
          <RecapRow label={t('screens.reference2')} value={reference} />
          <RecapRow label={t('screens.rendezVous')} value={t('screens.dateAtTime', { date: `${DAY_NAMES()[selectedDay.getDay()]} ${selectedDay.getDate()} ${MONTH_SHORT()[selectedDay.getMonth()]}`, time: selectedTime })} />
          <RecapRow label={t('screens.ville')} value={city} />
          <RecapRow label={t('screens.dureeSouhaitee')} value={durationLabel} />
          <RecapRow label={t('screens.personnes')} value={`${numberOfPeople}`} />
          <RecapRow label={t('screens.enfantS')} value={Array.isArray(childrenNames) ? childrenNames.join(', ') : undefined} />
          <RecapRow label={t('screens.trajetsJour')} value={`${tripsPerDay}`} />
          <RecapRow label={t('screens.contact')} value={`${firstName} ${lastName}`} />
          <RecapRow label={t('screens.email')} value={email} />
          <RecapRow label={t('screens.telephone')} value={phone} />
          <RecapRow label={t('screens.justificatifsJoints')} value={`${documents.length}`} />
        </View>

        <View style={styles.reminderCard}>
          <Text style={styles.reminderTitle}>{t('screens.aApporterLeJourDuRendez')}</Text>
          <Text style={styles.reminderItem}>{t('screens.unePieceDIdentiteValideVous')}</Text>
          <Text style={styles.reminderItem}>{t('screens.lesOriginauxDesJustificatifsDeL')}</Text>
          <Text style={styles.reminderItem}>{t('screens.arrivez10MinutesAvantVotreCreneau')}</Text>
        </View>

        <Pressable style={styles.primaryBtn} onPress={() => navigation.popToTop()}>
          <Text style={styles.primaryBtnText}>{t('screens.retourALAccueil')}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 60 }}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('screens.retour')}</Text></Pressable>

      <Text style={typography.display}>{t('screens.rendezVousEnAgence')}</Text>
      <Text style={styles.intro}>{t('screens.leService')}{' '}{title || 'Maya Mwana'}{' '}{t('screens.necessiteUneInscriptionEnPersonneJoignez')}</Text>

      <View style={styles.recapCard}>
        <Text style={styles.recapTitle}>{t('screens.votreDemande')}</Text>
        <RecapRow label={t('screens.dureeSouhaitee')} value={durationLabel} />
        <RecapRow label={t('screens.personnes')} value={`${numberOfPeople}`} />
        <RecapRow label={t('screens.enfantS')} value={Array.isArray(childrenNames) ? childrenNames.join(', ') : undefined} />
        <RecapRow label={t('screens.trajetsJour')} value={`${tripsPerDay}`} />
        <RecapRow label={t('screens.ville')} value={city} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.sectionTitle}>{t('screens.vosCoordonnees')}</Text>
      <Text style={styles.sectionHint}>{t('screens.pourVousContacterEtConfirmerVotre')}</Text>

      <Text style={styles.label}>{t('screens.prenom')}</Text>
      <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="Fatima" placeholderTextColor={colors.slate} />

      <Text style={styles.label}>{t('screens.nom')}</Text>
      <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Ali" placeholderTextColor={colors.slate} />

      <Text style={styles.label}>{t('screens.email')}</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder={t('screens.vousExempleCom')} placeholderTextColor={colors.slate} />

      <Text style={styles.label}>{t('screens.numeroDeContact')}</Text>
      <PhoneInput value={phone} onChange={(v) => setPhone(v)} />

      <Text style={styles.sectionTitle}>{t('screens.justificatifs')}</Text>
      <Text style={styles.sectionHint}>{t('screens.pieceDIdentiteDeLEnfant')}</Text>

      <View style={styles.docsGrid}>
        {documents.map((doc, index) => (
          <Pressable key={index} style={styles.docThumbWrap} onPress={() => handleRemoveDocument(index)}>
            <Image source={{ uri: doc }} style={styles.docThumb} />
            <View style={styles.docRemoveBadge}><Text style={styles.docRemoveText}>×</Text></View>
          </Pressable>
        ))}
        <Pressable style={styles.docAddBtn} onPress={handleAddDocument}>
          <Text style={styles.docAddIcon}>+</Text>
          <Text style={styles.docAddLabel}>{t('screens.ajouter2')}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>{t('screens.choisissezUnRendezVous')}</Text>
      <Text style={styles.sectionHint}>{t('screens.jourEtHeureDePassageEn')}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {nextDays.map((d) => {
          const active = selectedDay?.toDateString() === d.toDateString();
          return (
            <Pressable key={d.toISOString()} style={[styles.dayPill, active && styles.pillActive]} onPress={() => setSelectedDay(d)}>
              <Text style={[styles.dayPillWeekday, active && styles.pillTextActive]}>{DAY_NAMES()[d.getDay()]}</Text>
              <Text style={[styles.dayPillDate, active && styles.pillTextActive]}>{d.getDate()} {MONTH_SHORT()[d.getMonth()]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.wrapRow, { marginTop: 12 }]}>
        {TIME_SLOTS.map((t) => (
          <Pressable key={t} style={[styles.pill, selectedTime === t && styles.pillActive]} onPress={() => setSelectedTime(t)}>
            <Text style={[styles.pillText, selectedTime === t && styles.pillTextActive]}>{t}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.reminderCard}>
        <Text style={styles.reminderTitle}>{t('screens.aApporterLeJourDuRendez')}</Text>
        <Text style={styles.reminderItem}>{t('screens.unePieceDIdentiteValideVous')}</Text>
        <Text style={styles.reminderItem}>{t('screens.lesOriginauxDesJustificatifsJointsCi')}</Text>
      </View>

      <Pressable style={styles.primaryBtn} onPress={handleConfirm} disabled={loading}>
        {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryBtnText}>{t('screens.confirmerLaDemandeDeRendezVous')}</Text>}
      </Pressable>
    </ScrollView>
  );
}

function RecapRow({ label, value }: { label: string; value?: string | number }) {
  if (!value) return null;
  return (
    <View style={styles.recapRow}>
      <Text style={styles.recapLabel}>{label}</Text>
      <Text style={styles.recapValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
  intro: { fontSize: 14, color: colors.slate, marginTop: 8, lineHeight: 20 },
  error: { backgroundColor: '#FDECEC', color: colors.danger, fontSize: 13, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, marginTop: 20 },

  recapCard: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, marginTop: 20 },
  recapTitle: { fontSize: 13.5, fontWeight: '800', color: colors.charcoal, marginBottom: 10 },
  recapRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  recapLabel: { fontSize: 12.5, color: colors.slate },
  recapValue: { fontSize: 12.5, fontWeight: '700', color: colors.charcoal, flexShrink: 1, textAlign: 'right' },

  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: colors.charcoal, marginTop: 26 },
  sectionHint: { fontSize: 12.5, color: colors.slate, marginTop: 3, marginBottom: 12, lineHeight: 17 },

  label: { ...typography.caption, marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: colors.line, fontSize: 14.5, color: colors.charcoal },

  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pillActive: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.charcoal },
  pillTextActive: { color: colors.white },

  dayPill: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  dayPillWeekday: { fontSize: 10, fontWeight: '700', color: colors.slate, textTransform: 'uppercase' },
  dayPillDate: { fontSize: 12.5, fontWeight: '800', color: colors.charcoal, marginTop: 2 },

  docsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  docThumbWrap: { width: 76, height: 76, borderRadius: radius.md, overflow: 'hidden', position: 'relative' },
  docThumb: { width: '100%', height: '100%' },
  docRemoveBadge: { position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  docRemoveText: { color: colors.white, fontSize: 13, fontWeight: '800', lineHeight: 15 },
  docAddBtn: { width: 76, height: 76, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  docAddIcon: { fontSize: 22, fontWeight: '800', color: colors.ocean, lineHeight: 24 },
  docAddLabel: { fontSize: 10.5, color: colors.slate, marginTop: 2, fontWeight: '600' },

  reminderCard: { backgroundColor: '#FFF8E8', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, marginTop: 22 },
  reminderTitle: { fontSize: 13, fontWeight: '800', color: colors.charcoal, marginBottom: 8 },
  reminderItem: { fontSize: 12.5, color: colors.charcoal, lineHeight: 19 },

  primaryBtn: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 30, minHeight: 52, justifyContent: 'center' },
  primaryBtnText: { ...typography.button },

  successBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#E3F6EE', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  successText: { fontSize: 14, color: colors.slate, marginTop: 10, lineHeight: 20 },
});
