import React from 'react';
import { View, Text, Image, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';

export default function WelcomeScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { country } = useCountry();
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Image source={require('../../../assets/logo-wordmark.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Maya" />
        <Text style={styles.slogan}>{t('app.slogan')}</Text>
        <Text style={styles.tagline}>{t('welcome.tagline', { context: country.id })}</Text>
        <Pressable onPress={() => navigation.navigate('CountrySelect')}>
          <Text style={styles.countryLink}>{country.flag} {country.name} ▾</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.h1}>{t('auth.welcome')}</Text>
        <Text style={styles.body}>{t('auth.whoAreYou')}</Text>

        <Pressable style={styles.roleCard} onPress={() => navigation.navigate('UserWelcome')}>
          <Text style={styles.roleIcon}>🧳</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.roleTitle}>{t('auth.iAmUser')}</Text>
            <Text style={styles.roleSub}>{t('auth.iAmUserSub')}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Pressable style={[styles.roleCard, styles.roleCardDark]} onPress={() => navigation.navigate('ProRoleChoice')}>
          <Text style={styles.roleIcon}>🚐</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.roleTitle, { color: colors.white }]}>{t('auth.iAmPro')}</Text>
            <Text style={[styles.roleSub, { color: colors.sand }]}>{t('auth.iAmProSub')}</Text>
          </View>
          <Text style={[styles.chevron, { color: colors.white }]}>›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  countryLink: { color: colors.white, fontWeight: '700', marginTop: 12, opacity: 0.9 },
  container: { flex: 1, backgroundColor: colors.ocean },
  hero: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  logo: { width: 220, height: 57, marginBottom: 10 },
  slogan: { fontSize: 16, fontStyle: 'italic', color: colors.ylang, marginTop: 6 },
  tagline: { fontSize: 17, color: colors.sand, marginTop: 14, lineHeight: 24 },
  card: {
    backgroundColor: colors.sand,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 28,
    paddingBottom: 40,
  },
  h1: { ...typography.h1, marginBottom: 8 },
  body: { ...typography.bodyMuted, marginBottom: 22, lineHeight: 21 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  roleCardDark: { backgroundColor: colors.onyx, borderColor: colors.onyx },
  roleIcon: { fontSize: 26, marginRight: 14 },
  roleTitle: { fontSize: 15.5, fontWeight: '800', color: colors.charcoal },
  roleSub: { fontSize: 12, color: colors.slate, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.slate, marginLeft: 8 },
});
