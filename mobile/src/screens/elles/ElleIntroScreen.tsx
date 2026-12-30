import React from 'react';
import { View, Text, Image, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, softShadow } from '../../theme/colors';
import { MAYA_SERVICES } from '../../constants/mayaServices';

// Raha Elles : page de présentation (sécurité), puis accès à la réservation.
const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }[] = [
  { icon: 'shield-checkmark', title: 'Chauffeuses du programme Elles', text: 'Dossier et documents vérifiés par l’équipe Raha avant toute course.' },
  { icon: 'navigate', title: 'Trajet suivi en direct', text: 'Suivez votre course sur la carte, de la prise en charge à l’arrivée.' },
  { icon: 'share-social', title: 'Partagez votre trajet', text: 'Envoyez un lien de suivi à un proche, qui voit où vous êtes.' },
  { icon: 'alert-circle', title: 'Bouton SOS', text: 'En cas de problème, alertez l’équipe Raha en un geste pendant la course.' },
  { icon: 'keypad', title: 'Code de départ', text: 'La course ne démarre qu’avec votre code à 4 chiffres : bonne personne, bon véhicule.' },
  { icon: 'calendar', title: 'Programmez à l’avance', text: 'Réservez dès maintenant ou pour plus tard, et retrouvez vos trajets dans le calendrier.' },
];

export default function ElleIntroScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        <View style={styles.hero}>
          <Image source={MAYA_SERVICES.ELLES.image} style={styles.heroImage} resizeMode="cover" />
          <Pressable style={styles.back} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.charcoal} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={16} color={colors.ocean} />
            <Text style={styles.badgeText}>Votre sécurité d’abord</Text>
          </View>
          <Text style={styles.title}>Raha Elles</Text>
          <Text style={styles.subtitle}>Voyagez en toute sérénité avec nos chauffeuses.</Text>

          {FEATURES.map((f) => (
            <View key={f.title} style={[styles.feature, softShadow]}>
              <View style={styles.iconWrap}>
                <Ionicons name={f.icon} size={24} color={colors.ocean} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureText}>{f.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.cta} onPress={() => navigation.navigate('RideBooking', { mode: 'ELLES' })}>
          <Text style={styles.ctaText}>Accéder au service</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </Pressable>
        <Pressable onPress={() => navigation.navigate('RideCalendar')} hitSlop={8}>
          <Text style={styles.link}>Voir mes trajets programmés</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  hero: { height: 260, backgroundColor: colors.lavender },
  heroImage: { width: '100%', height: '100%' },
  back: { position: 'absolute', top: 48, left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  body: { marginTop: -28, backgroundColor: colors.sand, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.lavender, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 12.5, fontWeight: '800', color: colors.ocean },
  title: { fontSize: 32, fontWeight: '800', color: colors.charcoal, marginTop: 12 },
  subtitle: { fontSize: 15, color: colors.slate, marginTop: 4, marginBottom: 18, lineHeight: 21 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, marginBottom: 12 },
  iconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 15, fontWeight: '800', color: colors.charcoal },
  featureText: { fontSize: 12.5, color: colors.slate, marginTop: 2, lineHeight: 17 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.sand, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24, alignItems: 'center', gap: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.ocean, borderRadius: 28, height: 58, alignSelf: 'stretch' },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  link: { color: colors.ocean, fontWeight: '800', fontSize: 14 },
});
