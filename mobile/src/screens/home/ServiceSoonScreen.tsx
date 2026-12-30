import React from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { MAYA_SERVICES } from '../../constants/mayaServices';

// Service du catalogue Raha pas encore ouvert : écran d'attente soigné
export default function ServiceSoonScreen({ navigation, route }: any) {
  const { t } = useTranslation();
  const key: string = route.params?.key;
  const svc = MAYA_SERVICES[key];
  return (
    <View style={styles.container}>
      <Pressable style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>‹ {t('maya.back')}</Text>
      </Pressable>
      <View style={[styles.card, softShadow]}>
        {svc && <Image source={svc.image} style={styles.image} resizeMode="cover" />}
        <Text style={styles.title}>{t(`maya.svc.${key}`)}</Text>
        <View style={styles.badge}><Text style={styles.badgeText}>{t('maya.soonTitle')}</Text></View>
        <Text style={styles.text}>{t('maya.soonText')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 20, paddingTop: 60 },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontSize: 15, fontWeight: '700', color: colors.ocean },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', marginTop: 24, paddingBottom: 28 },
  image: { width: '100%', height: 190, backgroundColor: '#F5F1FD' },
  title: { fontSize: 24, fontWeight: '800', color: colors.charcoal, marginTop: 20 },
  badge: { backgroundColor: colors.lavender, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10 },
  badgeText: { fontSize: 12.5, fontWeight: '800', color: colors.ocean },
  text: { fontSize: 14, color: colors.slate, textAlign: 'center', lineHeight: 20, marginTop: 14, paddingHorizontal: 28 },
});
