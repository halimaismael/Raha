import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { Button, Header } from '../components/ui';
import { api, apiError } from '../services/api';
import { chooseImage } from '../services/media';
import { useAuth } from '../context/AuthContext';
import { contactSupport } from './TrackingScreen';

const LABELS: Record<string, { t: string; icon: any }> = {
  ID: { t: "Pièce d'identité", icon: 'card-outline' },
  LICENSE: { t: 'Permis de conduire', icon: 'id-card-outline' },
  REGISTRATION: { t: 'Carte grise', icon: 'document-text-outline' },
  INSURANCE: { t: 'Assurance véhicule', icon: 'shield-checkmark-outline' },
  INSPECTION: { t: 'Contrôle technique', icon: 'construct-outline' },
};
const STATUS: Record<string, { t: string; bg: string; fg: string }> = {
  RECEIVED: { t: 'Reçu', bg: colors.primarySoft, fg: colors.primary },
  REVIEWING: { t: 'En cours', bg: colors.warnSoft, fg: '#B45309' },
  VALIDATED: { t: 'Validé', bg: colors.successSoft, fg: colors.success },
  REJECTED: { t: 'Refusé', bg: '#FDE8E8', fg: colors.danger },
};

export default function DocumentsScreen({ navigation }: any) {
  const { application, setApplication } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!application) return null;
  const docs = application.documents;
  const allReceived = application.requiredDocuments.every((k) => docs.some((d) => d.kind === k));

  function replace(kind: string) {
    chooseImage(async (file) => {
      setBusy(true);
      try {
        const { data } = await api.put(`/drive/application/documents/${kind}`, { file });
        setApplication(data);
        Alert.alert('Document', 'Document remplacé. Il sera revérifié.');
      } catch (e) { Alert.alert('Document', apiError(e)); } finally { setBusy(false); }
    });
  }

  return (
    <View style={s.container}>
      <Header title="Mes documents" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 18 }}>
        <View style={[s.banner, !allReceived && { backgroundColor: colors.warnSoft }]}>
          <Ionicons name={allReceived ? 'checkmark-circle' : 'alert-circle'} size={30} color={allReceived ? colors.success : '#B45309'} />
          <Text style={[s.bannerText, !allReceived && { color: '#B45309' }]}>{allReceived ? 'Tous vos documents ont été reçus' : 'Il manque des documents'}</Text>
        </View>
        {docs.map((d) => {
          const st = STATUS[d.status] || STATUS.RECEIVED;
          const lab = LABELS[d.kind] || { t: d.kind, icon: 'document-outline' };
          return (
            <View key={d.id} style={s.doc}>
              <View style={s.docIcon}><Ionicons name={lab.icon} size={24} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.docTitle}>{lab.t}</Text>
                {d.status === 'REJECTED' && <Text style={s.reason}>{d.rejectReason}</Text>}
              </View>
              {d.status === 'REJECTED' || d.status === 'RECEIVED' ? (
                <Pressable onPress={() => replace(d.kind)} disabled={busy} style={s.replace}><Text style={s.replaceText}>Remplacer</Text></Pressable>
              ) : null}
              <View style={[s.badge, { backgroundColor: st.bg }]}><Text style={[s.badgeText, { color: st.fg }]}>{st.t}</Text></View>
            </View>
          );
        })}
        <View style={s.tip}><Text style={s.tipText}>Si un document est refusé, vous pourrez le remplacer facilement.</Text></View>
        <Button label="Contacter le support" variant="ghost" onPress={contactSupport} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.successSoft, borderRadius: radius.md, padding: 16, marginBottom: 14 },
  bannerText: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.success },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 10 },
  docIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  docTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  reason: { fontSize: 12.5, color: colors.danger, marginTop: 2 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  replace: { paddingHorizontal: 8, paddingVertical: 4 },
  replaceText: { color: colors.primary, fontWeight: '800', fontSize: 12.5 },
  tip: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 14, marginVertical: 14 },
  tipText: { color: colors.ink, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
