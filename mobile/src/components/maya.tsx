import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle, Image, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, softShadow } from '../theme/colors';

// Briques visuelles communes du design « Raha » (violet, cartes arrondies,
// tuiles de services avec grande icône). Utilisées par Accueil, Services,
// Activité et Compte.

// Icône (emoji) et teinte de chaque service du catalogue. Quand on aura les
// icônes 3D définitives, il suffira de remplacer `emoji` par une `image`.
export const SERVICE_VISUALS: Record<string, { emoji: string; tint: string; badge?: string }> = {
  RIDE: { emoji: '🚕', tint: '#E9E2FF' },
  DEPLACEMENTS: { emoji: '🚗', tint: '#E9E2FF' },
  TAXI: { emoji: '🚕', tint: '#FFF1C9' },
  ELEGANCE: { emoji: '🕴️', tint: '#E3EAFF' },
  NOCES: { emoji: '💍', tint: '#FFE3EC' },
  COURSES: { emoji: '🛍️', tint: '#FFE9D6' },
  LOCATION: { emoji: '🔑', tint: '#E4E7F5' },
  VOYAGE: { emoji: '🚆', tint: '#DDEBFF' },
  LIVRAISON: { emoji: '📦', tint: '#FFEBD2' },
  TRANSFERT: { emoji: '✈️', tint: '#DDF1FF' },
  VOYAGO: { emoji: '🚌', tint: '#E3F5E5' },
  MWANA: { emoji: '🧒', tint: '#FFE6F0', badge: 'new' },
  EXCURSIONS: { emoji: '🏝️', tint: '#DDF5EF' },
};

export function ServiceTile({ label, emoji, tint, image, badge, onPress, style }: {
  label: string; emoji?: string; tint?: string; image?: any; badge?: string; onPress: () => void; style?: ViewStyle;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.tile, softShadow, pressed && { opacity: 0.85 }, style]} onPress={onPress}>
      {!!badge && (
        <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>
      )}
      {image ? (
        <Image source={image} style={styles.tileImage} resizeMode="cover" />
      ) : (
        <View style={[styles.tileIcon, { backgroundColor: tint || colors.lavender }]}>
          <Text style={styles.tileEmoji}>{emoji}</Text>
        </View>
      )}
      <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

// Bannière illustrée : l'image est collée à droite, le texte reste dans la zone
// de gauche. La hauteur suit le texte (jamais de débordement) avec un minimum
// égal à la hauteur naturelle de l'image.
export function PromoBanner({ image, ratio, bg, textWidth = '56%', onPress, children, style }: {
  image: any; ratio: number; bg: string; textWidth?: string; onPress: () => void; children: React.ReactNode; style?: ViewStyle;
}) {
  const width = Dimensions.get('window').width - 40;
  return (
    <Pressable onPress={onPress} style={[styles.banner, { minHeight: width / ratio, backgroundColor: bg }, style]}>
      <Image source={image} style={[styles.bannerImage, { aspectRatio: ratio }]} resizeMode="cover" />
      <View style={[styles.bannerText, { width: textWidth as any }]}>{children}</View>
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!action && (
        <Pressable style={styles.sectionAction} onPress={onAction}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Ionicons name="chevron-forward" size={13} color={colors.ocean} />
        </Pressable>
      )}
    </View>
  );
}

export function PillButton({ label, onPress, dark }: { label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable style={[styles.pillBtn, dark && { backgroundColor: colors.ocean }]} onPress={onPress}>
      <Text style={[styles.pillBtnText, dark && { color: colors.white }]}>{label}</Text>
      <Ionicons name="arrow-forward" size={14} color={dark ? colors.white : colors.charcoal} />
    </Pressable>
  );
}

// Grille de n colonnes sans dépendance : les tuiles se partagent la largeur.
export function TileGrid({ children, columns = 3 }: { children: React.ReactNode[]; columns?: number }) {
  const items = React.Children.toArray(children);
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ paddingHorizontal: 18 }}>
      {rows.map((row, r) => (
        <View key={r} style={styles.gridRow}>
          {row}
          {Array.from({ length: columns - row.length }).map((_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { marginHorizontal: 20, borderRadius: 28, overflow: 'hidden', justifyContent: 'center' },
  bannerImage: { position: 'absolute', right: 0, top: 0, bottom: 0 },
  bannerText: { paddingLeft: 18, paddingVertical: 14 },
  tile: {
    flex: 1, backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden',
    alignItems: 'center', minHeight: 118,
  },
  tileImage: { width: '100%', height: 76, backgroundColor: '#F5F1FD' },
  tileIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 14, marginBottom: 8 },
  tileEmoji: { fontSize: 34 },
  tileLabel: { fontSize: 12.5, fontWeight: '700', color: colors.charcoal, textAlign: 'center', paddingHorizontal: 6, paddingVertical: 9 },
  badge: {
    position: 'absolute', top: 8, right: 8, backgroundColor: colors.ocean, borderRadius: radius.pill,
    paddingHorizontal: 8, paddingVertical: 2, zIndex: 2,
  },
  badgeText: { fontSize: 9.5, fontWeight: '800', color: colors.white },
  gridRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: colors.charcoal, flexShrink: 1 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.line },
  sectionActionText: { fontSize: 12.5, fontWeight: '700', color: colors.ocean },
  pillBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 },
  pillBtnText: { fontSize: 13, fontWeight: '800', color: colors.charcoal },
});
