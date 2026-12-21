import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, typography } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';

// Affiché à la place de l'espace professionnel tant que le dossier du
// chauffeur indépendant n'a pas été validé par Raha (statut PENDING). Une
// fois validé (statut APPROVED), le RootNavigator bascule automatiquement
// vers l'espace professionnel complet dès que le profil est rafraîchi.
export default function IndependentPendingScreen() {
  const { t } = useTranslation();
  const { independentProfile, refreshProfile, logout } = useAuth();
  const [checking, setChecking] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
    }, [])
  );

  async function handleRefresh() {
    setChecking(true);
    try {
      await refreshProfile();
    } finally {
      setChecking(false);
    }
  }

  const suspended = independentProfile?.status === 'SUSPENDED';

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.icon}>{suspended ? '⛔' : '⏳'}</Text>
        <Text style={styles.title}>
          {suspended ? t('screens.compteSuspendu') : t('screens.enAttenteDeValidation')}
        </Text>
        <Text style={styles.body}>
          {suspended
            ? t('screens.votreCompteAEteSuspenduPar')
            : t('screens.bonjourVotreDossierEstEnCours', { v0: independentProfile?.firstName || '' })}
        </Text>

        {!suspended && (
          <Pressable style={styles.refreshBtn} onPress={handleRefresh} disabled={checking}>
            {checking ? <ActivityIndicator color={colors.white} /> : <Text style={styles.refreshBtnText}>{t('screens.actualiser')}</Text>}
          </Pressable>
        )}

        <Pressable
          style={styles.logoutBtn}
          onPress={() => Alert.alert(t('screens.seDeconnecter'), t('screens.voulezVousVraimentVousDeconnecter'), [
            { text: t('screens.annuler'), style: 'cancel' },
            { text: t('screens.seDeconnecter'), style: 'destructive', onPress: logout },
          ])}
        >
          <Text style={styles.logoutText}>{t('screens.seDeconnecter')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.line, width: '100%' },
  icon: { fontSize: 40, marginBottom: 14 },
  title: { ...typography.h1, marginBottom: 10, textAlign: 'center' },
  body: { ...typography.bodyMuted, textAlign: 'center', lineHeight: 21 },
  refreshBtn: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingVertical: 14, paddingHorizontal: 32, marginTop: 24 },
  refreshBtnText: { ...typography.button },
  logoutBtn: { marginTop: 18, paddingVertical: 8 },
  logoutText: { color: colors.danger, fontWeight: '700', fontSize: 13.5 },
});
