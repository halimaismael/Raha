import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius } from '../theme';
import { Header } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getMe, Me, closeSocket } from '../services/rides';
import { contactSupport } from './TrackingScreen';

export default function ProfileScreen({ navigation }: any) {
  const { logout, application, refresh } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  useFocusEffect(useCallback(() => { getMe().then(setMe).catch(() => {}); refresh(); }, [refresh]));
  const d = me?.driver;
  const v = application?.vehicle;
  const Row = ({ icon, label, value, onPress }: { icon: any; label: string; value?: string; onPress?: () => void }) => (
    <Pressable style={s.row} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={s.rowLabel}>{label}</Text>
      {!!value && <Text style={s.rowValue} numberOfLines={1}>{value}</Text>}
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
  return (
    <View style={s.container}>
      <Header title="Profil" />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
        <View style={s.head}>
          <View style={s.avatar}>{d?.photoUrl ? <Image source={{ uri: d.photoUrl }} style={{ width: 84, height: 84 }} /> : <Ionicons name="person" size={40} color={colors.primary} />}</View>
          <Text style={s.name}>{d ? `${d.firstName} ${d.lastName}` : ''}</Text>
          {!!d?.professionalCode && <View style={s.code}><Text style={s.codeText}>{d.professionalCode}</Text></View>}
          <Text style={s.rating}>★ {me ? me.ratingAvg.toFixed(1).replace('.', ',') : '—'} ({me?.ratingCount ?? 0} avis)</Text>
        </View>
        <View style={s.card}>
          <Row icon="call-outline" label="Téléphone" value={d?.phone} />
          <Row icon="mail-outline" label="E-mail" value={d?.email || '—'} />
          <Row icon="car-outline" label="Véhicule" value={v?.brand ? `${v.brand} ${v.model}` : '—'} />
          <Row icon="reader-outline" label="Immatriculation" value={v?.plate || '—'} />
        </View>
        <View style={s.card}>
          <Row icon="folder-open-outline" label="Mes documents" onPress={() => navigation.navigate('Documents')} />
          <Row icon="notifications-outline" label="Notifications" onPress={() => navigation.navigate('Notifications')} />
          <Row icon="document-text-outline" label="Conditions d'utilisation" onPress={() => navigation.navigate('Terms')} />
          <Row icon="headset-outline" label="Contacter le support" onPress={contactSupport} />
        </View>
        <Pressable style={s.logout} onPress={() => Alert.alert('Déconnexion', 'Se déconnecter ?', [{ text: 'Non' }, { text: 'Oui', onPress: () => { closeSocket(); logout(); } }])}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} /><Text style={s.logoutText}>Se déconnecter</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  head: { alignItems: 'center', marginBottom: 16 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 21, fontWeight: '800', color: colors.ink, marginTop: 10 },
  code: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 5, marginTop: 8 },
  codeText: { color: colors.primary, fontWeight: '800', letterSpacing: 0.5 },
  rating: { color: colors.muted, marginTop: 8, fontSize: 14 },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, marginBottom: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowLabel: { flex: 1, fontSize: 15.5, color: colors.ink, fontWeight: '600' },
  rowValue: { color: colors.muted, fontSize: 14.5, maxWidth: '48%' },
  logout: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 16 },
  logoutText: { color: colors.danger, fontWeight: '800', fontSize: 16 },
});
