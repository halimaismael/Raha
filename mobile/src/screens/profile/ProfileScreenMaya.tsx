import React from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useCountry } from '../../context/CountryContext';
import { SUPPORTED_LANGUAGES } from '../../i18n';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function ProfileScreenMaya({ navigation }: any) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { country, language, setLanguage } = useCountry();

  function chooseLanguage() {
    Alert.alert(t('language.title'), undefined, [
      ...SUPPORTED_LANGUAGES.map((lang) => ({ text: t(`language.${lang}`), onPress: () => setLanguage(lang) })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }

  const initials = `${user?.firstName?.charAt(0) ?? ''}${user?.lastName?.charAt(0) ?? ''}`.toUpperCase();

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: 62, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t('maya.account')}</Text>
        <Pressable style={styles.gear} onPress={chooseLanguage}>
          <Ionicons name="settings-outline" size={22} color={colors.charcoal} />
        </Pressable>
      </View>

      {/* Carte profil */}
      <View style={[styles.profileCard, softShadow]}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initials || '👤'}</Text></View>
        <Text style={styles.name}>{user?.firstName} {user?.lastName}</Text>
        <Text style={styles.contact}>{user?.email || user?.phone}</Text>
        <Pressable style={styles.editBtn} onPress={() => navigation.navigate('CountrySelect')}>
          <Text style={styles.editText}>{country.flag}  {country.name}</Text>
        </Pressable>
      </View>

      {/* Menu principal */}
      <View style={[styles.menu, softShadow]}>
        <Row icon="car-outline" label={t('maya.myRides')} onPress={() => navigation.navigate('MyRides')} />
        <Row icon="calendar-outline" label={t('maya.myBookings')} onPress={() => navigation.getParent()?.navigate('Activité')} />
        <Row icon="calendar-number-outline" label={t('maya.planOutings')} onPress={() => navigation.navigate('PlanifierSortie')} />
        <Row icon="map-outline" label={t('maya.tourism')} onPress={() => navigation.navigate('MapExplore')} />
        <Row icon="bed-outline" label={t('maya.lodging')} onPress={() => navigation.navigate('Lodging')} />
        <Row icon="briefcase-outline" label={t('maya.becomePro')} onPress={() => navigation.navigate('BecomeProfessional')} last />
      </View>

      <View style={[styles.menu, softShadow]}>
        <Row icon="card-outline" label={t('maya.payment')} />
        <Row icon="notifications-outline" label={t('maya.notifications')} onPress={() => navigation.navigate('Notifications')} />
        <Row icon="settings-outline" label={`${t('maya.settings')} · ${t(`language.${language}`)}`} onPress={chooseLanguage} />
        <Row icon="help-circle-outline" label={t('maya.help')} />
        <Row icon="information-circle-outline" label={t('maya.about')} last />
      </View>

      <Pressable
        style={styles.logoutBtn}
        onPress={() => Alert.alert(t('profile.logoutTitle'), t('profile.logoutConfirm'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('profile.logout'), style: 'destructive', onPress: logout },
        ])}
      >
        <Ionicons name="log-out-outline" size={20} color={colors.danger} />
        <Text style={styles.logoutText}>{t('maya.logout')}</Text>
      </Pressable>
    </ScrollView>
  );
}

function Row({ icon, label, onPress, last }: { icon: IconName; label: string; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable style={[styles.row, !last && styles.rowBorder]} onPress={onPress} disabled={!onPress}>
      <Ionicons name={icon} size={22} color={colors.ocean} style={{ marginRight: 14 }} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.slate} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  title: { fontSize: 30, fontWeight: '800', color: colors.charcoal },
  gear: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },

  profileCard: { backgroundColor: colors.white, marginHorizontal: 20, marginTop: 18, borderRadius: radius.lg, alignItems: 'center', paddingVertical: 22, paddingHorizontal: 16 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: colors.ocean, fontSize: 28, fontWeight: '800' },
  name: { fontSize: 19, fontWeight: '800', color: colors.charcoal },
  contact: { fontSize: 13, color: colors.slate, marginTop: 3 },
  editBtn: { marginTop: 14, backgroundColor: colors.lavender, borderRadius: radius.pill, paddingHorizontal: 20, paddingVertical: 9 },
  editText: { fontSize: 13, fontWeight: '800', color: colors.ocean },

  menu: { backgroundColor: colors.white, marginHorizontal: 20, marginTop: 16, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 18 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.sand },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.charcoal },

  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 20, marginTop: 18, backgroundColor: '#FFE9EC', borderRadius: radius.pill, paddingVertical: 15 },
  logoutText: { color: colors.danger, fontWeight: '800', fontSize: 15 },
});
