import React from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useCountry } from '../../context/CountryContext';
import { SUPPORTED_LANGUAGES } from '../../i18n';

export default function ProfileScreenClassic({ navigation }: any) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { country, language, setLanguage } = useCountry();

  function chooseLanguage() {
    Alert.alert(t('language.title'), undefined, [
      ...SUPPORTED_LANGUAGES.map((lang) => ({ text: t(`language.${lang}`), onPress: () => setLanguage(lang) })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: 70, paddingHorizontal: 20, paddingBottom: 40 }}>
      <View style={styles.header}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}</Text></View>
        <Text style={typography.h1}>{user?.firstName} {user?.lastName}</Text>
        <Text style={typography.bodyMuted}>{user?.phone}</Text>
      </View>

      {/* Pays et langue : modifiables à tout moment */}
      <View style={[styles.menu, { marginBottom: 16 }]}>
        <MenuItem
          label={`${t('country.current')} : ${country.flag} ${country.name}`}
          icon="🌍"
          onPress={() => navigation.navigate('CountrySelect')}
        />
        <MenuItem label={`${t('language.title')} : ${t(`language.${language}`)}`} icon="🗣️" onPress={chooseLanguage} />
      </View>

      <View style={styles.menu}>
        <MenuItem label={t('profile.myInfo')} icon="👤" />
        <MenuItem label={t('profile.paymentMethods')} icon="💳" />
        <MenuItem label={t('profile.notifications')} icon="🔔" />
        <MenuItem label={t('profile.help')} icon="🆘" />
      </View>

      <Pressable
        style={styles.logoutBtn}
        onPress={() => Alert.alert(t('profile.logoutTitle'), t('profile.logoutConfirm'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('profile.logout'), style: 'destructive', onPress: logout },
        ])}
      >
        <Text style={styles.logoutText}>{t('profile.logout')}</Text>
      </Pressable>
    </ScrollView>
  );
}

function MenuItem({ label, icon, onPress }: { label: string; icon: string; onPress?: () => void }) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress} disabled={!onPress}>
      <Text style={{ fontSize: 20, marginRight: 14 }}>{icon}</Text>
      <Text style={{ ...typography.body, flex: 1 }}>{label}</Text>
      <Text style={{ color: colors.slate, fontSize: 20 }}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { alignItems: 'center', marginBottom: 30 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.ocean, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: colors.white, fontSize: 24, fontWeight: '800' },
  menu: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  logoutBtn: { marginTop: 30, alignItems: 'center', paddingVertical: 16 },
  logoutText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
});
