import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { Button, Header } from '../components/ui';

const POINTS = ['Processus sécurisé', 'Accompagnement dédié', 'Assistance 24/7'];

export default function JoinScreen({ route, navigation }: any) {
  const program: 'DRIVE' | 'ELLES' = route.params?.program === 'ELLES' ? 'ELLES' : 'DRIVE';
  return (
    <View style={s.container}>
      <Header onBack={() => navigation.goBack()} />
      <View style={s.hero}>
        <View style={s.circle}>
          <Image source={program === 'ELLES' ? require('../../assets/driver-woman.png') : require('../../assets/driver-man.png')} style={s.person} resizeMode="cover" />
        </View>
        <View style={s.shield}><Ionicons name="checkmark" size={22} color="#fff" /></View>
      </View>
      <View style={{ paddingHorizontal: 24 }}>
        <Text style={s.title}>Rejoignez notre communauté de chauffeurs</Text>
        <Text style={s.sub}>Gagnez des revenus en toute sécurité avec Raha Drive ou Raha Elles.</Text>
        {POINTS.map((p) => (
          <View key={p} style={s.point}>
            <View style={s.tick}><Ionicons name="checkmark" size={15} color="#fff" /></View>
            <Text style={s.pointText}>{p}</Text>
          </View>
        ))}
      </View>
      <View style={s.footer}>
        <Button label="Commencer ma demande" onPress={() => navigation.navigate('Signup', { program })} />
        <Text style={s.login} onPress={() => navigation.navigate('Login')}>Déjà inscrit ? <Text style={{ color: colors.primary, fontWeight: '800' }}>Se connecter</Text></Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  hero: { alignItems: 'center', marginTop: 6, marginBottom: 14 },
  circle: { width: 190, height: 190, borderRadius: 95, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center' },
  person: { width: 150, height: 200, marginTop: 14 },
  shield: { position: 'absolute', right: '26%', top: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white },
  title: { fontSize: 25, fontWeight: '800', color: colors.ink, textAlign: 'center', lineHeight: 31 },
  sub: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 10, marginBottom: 18, lineHeight: 21 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12, paddingHorizontal: 20 },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  pointText: { fontSize: 16, color: colors.ink, fontWeight: '600' },
  footer: { position: 'absolute', left: 24, right: 24, bottom: 34, gap: 16 },
  login: { textAlign: 'center', fontSize: 15, color: colors.ink },
});
