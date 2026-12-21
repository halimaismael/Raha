import React, { useState } from 'react';
import { Pressable, Text, StyleSheet, Alert, Linking, ActivityIndicator } from 'react-native';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { ridesApi } from '../services/rides';

// Bouton SOS (passager et chauffeur) : envoie une alerte à l'équipe Raha
// avec la position actuelle, puis propose d'appeler le numéro d'urgence
// local s'il est configuré pour le pays.
export default function SosButton({ rideId, bookingId, style }: { rideId?: string; bookingId?: string; style?: any }) {
  const { t } = useTranslation();
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      let coords: { lat?: number; lng?: number } = {};
      try {
        const pos = await Location.getLastKnownPositionAsync();
        if (pos) coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } catch { /* la position de la course sera utilisée */ }
      const res = await ridesApi.sos({ rideId, bookingId, ...coords });
      const buttons: any[] = [{ text: 'OK' }];
      if (res.emergencyNumber) {
        buttons.unshift({
          text: t('ride.sos.callEmergency', { number: res.emergencyNumber }),
          onPress: () => Linking.openURL(`tel:${res.emergencyNumber}`),
        });
      }
      Alert.alert(t('ride.sos.sent'), t('ride.sos.sentBody'), buttons);
    } catch {
      Alert.alert(t('ride.sos.title'), t('ride.sos.error'));
    } finally {
      setSending(false);
    }
  }

  function confirm() {
    Alert.alert(t('ride.sos.title'), t('ride.sos.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('ride.sos.send'), style: 'destructive', onPress: send },
    ]);
  }

  return (
    <Pressable style={[styles.btn, style]} onPress={confirm} disabled={sending}>
      {sending ? <ActivityIndicator color={colors.white} size="small" /> : <Text style={styles.text}>{t('ride.sos.button')}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: 52, height: 40, paddingHorizontal: 12, borderRadius: 20, backgroundColor: colors.danger,
    alignItems: 'center', justifyContent: 'center', elevation: 3,
  },
  text: { color: colors.white, fontWeight: '800', fontSize: 14, letterSpacing: 1 },
});
