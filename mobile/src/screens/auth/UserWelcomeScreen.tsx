import React from 'react';
import { View, Text, Image, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';

export default function UserWelcomeScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { country } = useCountry();
  const ctx = { context: country.id };
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Image source={require('../../../assets/logo-wordmark.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Maya" />
        <Text style={styles.slogan}>{t('app.slogan')}</Text>
        <Text style={styles.tagline}>{t('welcome.tagline', ctx)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h1}>{t('auth.welcome')}</Text>
        <Text style={styles.body}>{t('auth.userIntro', ctx)}</Text>

        <Pressable style={styles.primaryBtn} onPress={() => navigation.navigate('Register')}>
          <Text style={styles.primaryBtnText}>{t('auth.createAccount')}</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.secondaryBtnText}>{t('auth.haveAccount')}</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Welcome')}>
          <Text style={styles.backLink}>{t('auth.notMe')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  body: { ...typography.bodyMuted, marginBottom: 24, lineHeight: 21 },
  primaryBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: { ...typography.button },
  secondaryBtn: {
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.ocean,
  },
  secondaryBtnText: { ...typography.button, color: colors.ocean },
  backLink: { ...typography.bodyMuted, textAlign: 'center', marginTop: 18 },
});
