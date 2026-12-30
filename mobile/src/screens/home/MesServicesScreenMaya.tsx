import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { MAYA_SERVICES } from '../../constants/mayaServices';

// Onglet « Services » (design Raha) : grille de grandes cartes à deux colonnes,
// recherche, filtre « disponibles », et bandeau Raha Elles.
interface Item { key: string; image?: any; emoji?: string; route: string; params?: any; soon?: boolean }

const ITEMS: Item[] = [
  { key: 'COURSE', image: MAYA_SERVICES.COURSE.image, route: 'RideRequest' },
  { key: 'MOTO', image: MAYA_SERVICES.MOTO.image, route: 'ServiceSoon', soon: true },
  { key: 'VELOS', image: MAYA_SERVICES.VELOS.image, route: 'ServiceSoon', soon: true },
  { key: 'TRAINS', image: MAYA_SERVICES.TRAINS.image, route: 'ServiceSoon', soon: true },
  { key: 'REPAS', image: MAYA_SERVICES.REPAS.image, route: 'ServiceSoon', soon: true },
  { key: 'SHOPPING', image: MAYA_SERVICES.SHOPPING.image, route: 'CoursesIntro', params: { purpose: 'Course en ville' } },
  { key: 'COLIS', emoji: '📦', route: 'AgencyList', params: { type: 'CAMION', purpose: 'Livraison de colis' } },
  { key: 'HOTELS', emoji: '🏨', route: 'Lodging' },
  { key: 'SANTE', emoji: '🩺', route: 'ServiceSoon', soon: true },
  { key: 'PETS', emoji: '🐾', route: 'ServiceSoon', soon: true },
];

export default function MesServicesScreenMaya({ navigation }: any) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [onlyLive, setOnlyLive] = useState(false);

  const label = (key: string) => t(`maya.svc.${key}`);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ITEMS.filter((i) => (!onlyLive || !i.soon) && (!q || label(i.key).toLowerCase().includes(q)));
  }, [query, onlyLive, t]);

  const open = (i: Item) => navigation.navigate(i.route, { ...(i.params || {}), key: i.key });

  const rows: Item[][] = [];
  for (let k = 0; k < list.length; k += 2) rows.push(list.slice(k, k + 2));

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingTop: 58, paddingBottom: 24 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('maya.services')}</Text>
            <Text style={styles.subtitle}>{t('maya.servicesSubtitle')}</Text>
          </View>
          <Pressable style={styles.bell} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={26} color={colors.ocean} />
            <View style={styles.bellDot} />
          </Pressable>
        </View>

        {/* Recherche + filtre */}
        <View style={styles.searchRow}>
          <View style={[styles.search, softShadow]}>
            <Ionicons name="search" size={19} color={colors.ocean} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('maya.searchService')}
              placeholderTextColor={colors.slate}
              value={query}
              onChangeText={setQuery}
            />
          </View>
          <Pressable style={[styles.filterBtn, onlyLive && { backgroundColor: colors.oceanDark }]} onPress={() => setOnlyLive((v) => !v)}>
            <Ionicons name="options-outline" size={22} color={colors.white} />
          </Pressable>
        </View>

        {/* Grille 2 colonnes */}
        <View style={{ paddingHorizontal: 16, marginTop: 6 }}>
          {rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((i) => (
                <Pressable key={i.key} style={[styles.card, softShadow]} onPress={() => open(i)}>
                  <View style={styles.cardArt}>
                    {i.image
                      ? <Image source={i.image} style={styles.cardImage} resizeMode="cover" />
                      : <Text style={styles.cardEmoji}>{i.emoji}</Text>}
                  </View>
                  <View style={styles.cardFooter}>
                    <Text style={styles.cardLabel} numberOfLines={1}>{label(i.key)}</Text>
                    <View style={styles.arrow}><Ionicons name="arrow-forward" size={17} color={colors.ocean} /></View>
                  </View>
                </Pressable>
              ))}
              {row.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          ))}
          {list.length === 0 && <Text style={styles.empty}>{t('maya.noResult')}</Text>}
        </View>

        {/* Bandeau Raha Elles */}
        <Pressable style={[styles.elles, softShadow]} onPress={() => navigation.navigate('ServiceSoon', { key: 'ELLES' })}>
          <Ionicons name="shield-checkmark" size={38} color={colors.ocean} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.ellesTitle}>{t('maya.ellesTitle')}</Text>
            <Text style={styles.ellesText}>{t('maya.ellesText')}</Text>
          </View>
          <Image source={MAYA_SERVICES.ELLES.image} style={styles.ellesImage} resizeMode="cover" />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20 },
  title: { fontSize: 36, fontWeight: '800', color: colors.charcoal, letterSpacing: -0.5 },
  subtitle: { fontSize: 13.5, color: colors.ocean, fontWeight: '600', marginTop: 2 },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  bellDot: { position: 'absolute', top: 8, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginTop: 18, marginBottom: 12 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, height: 52 },
  searchInput: { flex: 1, fontSize: 14.5, color: colors.charcoal, padding: 0 },
  filterBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.ocean, alignItems: 'center', justifyContent: 'center' },

  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  card: { flex: 1, backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden' },
  cardArt: { height: 92, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F1FD' },
  cardImage: { width: '100%', height: '100%' },
  cardEmoji: { fontSize: 52 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 14, paddingRight: 10, paddingVertical: 10 },
  cardLabel: { fontSize: 15, fontWeight: '800', color: colors.charcoal, flexShrink: 1 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  empty: { textAlign: 'center', color: colors.slate, marginTop: 30 },

  elles: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.lavender, marginHorizontal: 16, marginTop: 6, borderRadius: radius.lg, paddingLeft: 16, overflow: 'hidden', height: 96 },
  ellesTitle: { fontSize: 16, fontWeight: '800', color: colors.charcoal },
  ellesText: { fontSize: 12, color: colors.slate, marginTop: 3, lineHeight: 16 },
  ellesImage: { width: 130, height: 96 },
});
