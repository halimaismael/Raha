import React, { useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking, RefreshControl, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { Button, Header } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export const SUPPORT_EMAIL = 'support@raha.app'; // À remplacer par l'adresse réelle du support Raha

export function contactSupport() {
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Raha%20Drive%20-%20Support`).catch(() => Alert.alert('Support', `Écrivez-nous à ${SUPPORT_EMAIL}`));
}

const STATUS_LABEL: Record<string, { t: string; bg: string; fg: string }> = {
  DRAFT: { t: 'À compléter', bg: colors.warnSoft, fg: '#B45309' },
  SUBMITTED: { t: 'En cours', bg: colors.warnSoft, fg: '#B45309' },
  IN_REVIEW: { t: 'En cours', bg: colors.warnSoft, fg: '#B45309' },
  APPROVED: { t: 'Validé', bg: colors.successSoft, fg: colors.success },
  REJECTED: { t: 'Refusé', bg: '#FDE8E8', fg: colors.danger },
};

export default function TrackingScreen({ navigation }: any) {
  const { application, driver, refresh, logout } = useAuth();
  const [refreshing, setRefreshing] = React.useState(false);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 20000);
    return () => clearInterval(t);
  }, [refresh]);

  const onRefresh = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);
  if (!application) return null;
  const st = STATUS_LABEL[application.status] || STATUS_LABEL.SUBMITTED;
  const rejectedDocs = application.documents.filter((d) => d.status === 'REJECTED');
  const needsFix = application.status === 'REJECTED' || application.status === 'DRAFT' || rejectedDocs.length > 0;

  return (
    <View style={s.container}>
      <Header title="Suivi de ma candidature" right={<Pressable onPress={() => Alert.alert('Déconnexion', 'Se déconnecter ?', [{ text: 'Non' }, { text: 'Oui', onPress: logout }])} hitSlop={10}><Ionicons name="log-out-outline" size={24} color={colors.muted} /></Pressable>} />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={s.dossier}>
          <Text style={s.dossierText}>Dossier #{application.reference}</Text>
          <View style={[s.badge, { backgroundColor: st.bg }]}><Text style={[s.badgeText, { color: st.fg }]}>{st.t}</Text></View>
        </View>
        {driver && <Text style={s.hello}>{driver.firstName}, voici l'avancement de votre dossier.</Text>}

        {needsFix && (
          <View style={s.alert}>
            <Ionicons name="alert-circle" size={22} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={s.alertTitle}>{application.status === 'REJECTED' ? 'Dossier refusé' : rejectedDocs.length ? 'Un document est à remplacer' : 'Dossier à compléter'}</Text>
              {!!application.rejectionReason && <Text style={s.alertText}>{application.rejectionReason}</Text>}
              {rejectedDocs.map((d) => <Text key={d.id} style={s.alertText}>• {d.kind} : {d.rejectReason}</Text>)}
              <Pressable onPress={() => navigation.navigate(application.status === 'REJECTED' || application.status === 'DRAFT' ? 'Signup' : 'Documents')}>
                <Text style={s.alertLink}>{application.status === 'REJECTED' || application.status === 'DRAFT' ? 'Corriger mon dossier' : 'Remplacer le document'}</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={s.timeline}>
          {application.timeline.map((it, i) => {
            const done = it.state === 'DONE';
            const cur = it.state === 'CURRENT';
            return (
              <View key={it.key} style={s.row}>
                <View style={{ alignItems: 'center' }}>
                  <View style={[s.dot, done && { backgroundColor: colors.success }, cur && { backgroundColor: colors.primary }]}>
                    {done ? <Ionicons name="checkmark" size={16} color="#fff" /> : cur ? <Ionicons name="refresh" size={15} color="#fff" /> : <View style={s.dotInner} />}
                  </View>
                  {i < application.timeline.length - 1 && <View style={[s.line, done && { backgroundColor: colors.success }]} />}
                </View>
                <View style={{ flex: 1, paddingBottom: 24 }}>
                  <Text style={s.stepTitle}>{it.label}</Text>
                  {it.key === 'SUBMITTED' && it.at ? <Text style={s.stepSub}>{new Date(it.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
                    : <View style={[s.pill, cur ? { backgroundColor: colors.primarySoft } : null]}><Text style={[s.pillText, cur && { color: colors.primary }]}>{done ? 'Terminé' : cur ? 'En cours' : 'En attente'}</Text></View>}
                  {cur && it.hint ? <Text style={s.stepSub}>{it.hint}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>

        <Pressable style={s.docsBtn} onPress={() => navigation.navigate('Documents')}>
          <Ionicons name="folder-open-outline" size={22} color={colors.primary} />
          <Text style={s.docsText}>Mes documents</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>

        <View style={s.help}>
          <View style={s.helpIcon}><Ionicons name="headset" size={26} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.helpTitle}>Besoin d'aide ?</Text>
            <Pressable onPress={contactSupport}><Text style={s.helpLink}>Contactez notre support</Text></Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  dossier: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14 },
  dossierText: { fontSize: 15.5, fontWeight: '800', color: colors.ink },
  badge: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { fontWeight: '800', fontSize: 12.5 },
  hello: { color: colors.muted, fontSize: 14.5, marginTop: 12, marginBottom: 6 },
  alert: { flexDirection: 'row', gap: 10, backgroundColor: '#FDE8E8', borderRadius: radius.md, padding: 14, marginTop: 10 },
  alertTitle: { fontWeight: '800', color: colors.danger, fontSize: 15 },
  alertText: { color: colors.ink, fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  alertLink: { color: colors.primary, fontWeight: '800', marginTop: 8 },
  timeline: { marginTop: 20, paddingHorizontal: 6 },
  row: { flexDirection: 'row', gap: 14 },
  dot: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.white },
  line: { width: 3, flex: 1, backgroundColor: colors.line, marginVertical: 3 },
  stepTitle: { fontSize: 16.5, fontWeight: '800', color: colors.ink },
  stepSub: { fontSize: 13.5, color: colors.muted, marginTop: 4 },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, marginTop: 5 },
  pillText: { fontSize: 12, fontWeight: '800', color: colors.muted },
  docsBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, marginTop: 4 },
  docsText: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  help: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: 16, marginTop: 18 },
  helpIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  helpTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  helpLink: { color: colors.primary, fontWeight: '700', marginTop: 3, fontSize: 14.5 },
});
