import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors, radius } from '../theme';
import { Header } from '../components/ui';

const ITEMS = [
  ['Âge et permis', 'Avoir 18 ans minimum et un permis de conduire valide depuis au moins 1 an (ou selon la loi de votre pays).'],
  ['Véhicule', 'Conduire un véhicule en bon état, assuré, avec carte grise à votre nom ou une autorisation du propriétaire.'],
  ['Documents', 'Pièce d\'identité, permis, carte grise et assurance sont obligatoires. Le contrôle technique est demandé quand il existe dans votre pays.'],
  ['Vérification', 'L\'équipe Raha vérifie votre dossier sous 24 à 72 h. Vous êtes prévenu dans l\'app dès qu\'il y a une mise à jour.'],
  ['Commission', 'Raha prélève une commission sur chaque course, visible dans votre portefeuille. Le prix est calculé au kilomètre et à la minute.'],
  ['Sécurité', 'Un code de prise en charge est demandé au passager avant de démarrer la course. Un bouton d\'urgence est disponible.'],
];

// Les conditions ci-dessous sont un résumé : la version juridique complète doit être fournie par Raha.
export default function TermsScreen({ navigation }: any) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Nos conditions" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 18 }}>
        {ITEMS.map(([t, d]) => (
          <View key={t} style={s.card}><Text style={s.t}>{t}</Text><Text style={s.d}>{d}</Text></View>
        ))}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  t: { fontSize: 16, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  d: { fontSize: 14.5, color: colors.muted, lineHeight: 21 },
});
