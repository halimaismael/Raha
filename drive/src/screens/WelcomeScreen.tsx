import React from 'react';
import { View, Text, Pressable, StyleSheet, Image, ScrollView, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme';
import { Logo } from '../components/ui';

// Page principale : choix du programme (Raha Drive ou Raha Elles).
export default function WelcomeScreen({ navigation }: any) {
  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
      <View style={s.top}>
        <View style={{ alignItems: 'center', marginTop: 56 }}>
          <Logo size={30} />
          <Text style={s.tagline}>Conduisez, gagnez, évoluez</Text>
        </View>
        <Image source={require('../../assets/hero-car.png')} style={s.car} resizeMode="contain" />
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: -6 }}>
        <Pressable style={[s.card, shadow]} onPress={() => navigation.navigate('Join', { program: 'DRIVE' })}>
          <View style={s.avatarBox}><Image source={require('../../assets/driver-man.png')} style={s.avatar} resizeMode="cover" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Devenir chauffeur{'\n'}Raha Drive</Text>
            <Text style={s.cardSub}>Conduisez en toute liberté</Text>
          </View>
          <Ionicons name="arrow-forward" size={22} color={colors.primary} />
        </Pressable>

        <Pressable style={[s.card, shadow]} onPress={() => navigation.navigate('Join', { program: 'ELLES' })}>
          <View style={s.avatarBox}><Image source={require('../../assets/driver-woman.png')} style={s.avatar} resizeMode="cover" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Devenir chauffeuse{'\n'}Raha Elles</Text>
            <Text style={s.cardSub}>Conduisez en toute sécurité</Text>
          </View>
          <Ionicons name="arrow-forward" size={22} color={colors.primary} />
        </Pressable>

        <Pressable onPress={() => navigation.navigate('Login')} style={s.loginRow}>
          <Text style={s.loginText}>Déjà inscrit ? <Text style={{ color: colors.primary, fontWeight: '800' }}>Se connecter</Text></Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Terms')}>
          <Text style={s.link}>En savoir plus sur nos conditions</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  top: { backgroundColor: colors.primarySoft, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingBottom: 18, alignItems: 'center', overflow: 'hidden' },
  tagline: { marginTop: 8, fontSize: 15.5, color: colors.muted, fontWeight: '600' },
  car: { width: 250, height: 250, marginTop: 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, marginTop: 14, borderWidth: 1, borderColor: colors.line },
  avatarBox: { width: 74, height: 74, borderRadius: 37, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  avatar: { width: 74, height: 90, marginTop: 4 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, lineHeight: 22 },
  cardSub: { fontSize: 13.5, color: colors.muted, marginTop: 4 },
  loginRow: { alignItems: 'center', marginTop: 22 },
  loginText: { fontSize: 15, color: colors.ink },
  link: { textAlign: 'center', marginTop: 14, color: colors.primary, fontSize: 14, textDecorationLine: 'underline' },
});
