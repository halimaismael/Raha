import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function ApprovedScreen({ onContinue }: { onContinue: () => void }) {
  const { driver } = useAuth();
  return (
    <View style={s.container}>
      <View style={s.check}><Ionicons name="checkmark" size={46} color="#fff" /></View>
      <Text style={s.title}>Félicitations !</Text>
      <Text style={s.sub}>Votre compte chauffeur est activé avec succès.</Text>
      <Text style={s.sub2}>Vous pouvez maintenant vous connecter et commencer à recevoir des courses.</Text>
      {driver?.professionalCode && <View style={s.code}><Text style={s.codeLabel}>Votre identifiant</Text><Text style={s.codeVal}>{driver.professionalCode}</Text></View>}
      <View style={{ alignSelf: 'stretch', marginTop: 22 }}><Button label="Se connecter" onPress={onContinue} /></View>
      <Image source={require('../../assets/hero-car.png')} style={s.car} resizeMode="contain" />
    </View>
  );
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', padding: 28, paddingTop: 90 },
  check: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: 22 },
  sub: { fontSize: 17, color: colors.ink, textAlign: 'center', marginTop: 12, fontWeight: '600' },
  sub2: { fontSize: 15.5, color: colors.muted, textAlign: 'center', marginTop: 10, lineHeight: 22 },
  code: { backgroundColor: colors.primarySoft, borderRadius: 16, paddingHorizontal: 22, paddingVertical: 12, marginTop: 18, alignItems: 'center' },
  codeLabel: { color: colors.muted, fontSize: 12.5 },
  codeVal: { color: colors.primary, fontSize: 20, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  car: { width: 220, height: 200, position: 'absolute', bottom: 10 },
});
