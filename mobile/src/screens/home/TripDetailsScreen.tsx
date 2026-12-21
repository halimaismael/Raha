import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import * as Location from 'expo-location';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { useTranslation } from 'react-i18next';

// Étape entre "Qui vous conduit ?" (ChooseProviderScreen) et la liste des
// véhicules disponibles avec prix (AvailableVehiclesScreen) : l'usager
// indique où il se trouve (manuellement ou via le GPS) et où il va, avant
// de voir les prix.
export default function TripDetailsScreen({ route, navigation }: any) {
  const { t } = useTranslation();
  const { capital } = useCountry();
  const { purpose, title, ownerType, scheduledDateISO } = route.params || {};

  const [pickupName, setPickupName] = useState('');
  const [destinationName, setDestinationName] = useState('');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  async function useGPS() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          t('screens.localisationRefusee'),
          t('screens.autorisezLAccesAVotrePosition')
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setPickupCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      try {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        if (place) {
          const label = [place.name || place.street, place.city || place.subregion].filter(Boolean).join(', ');
          setPickupName(label || t('screens.maPositionActuelle'));
        } else {
          setPickupName(t('screens.maPositionActuelle'));
        }
      } catch {
        setPickupName(t('screens.maPositionActuelle'));
      }
    } catch {
      Alert.alert(t('screens.erreur'), t('screens.impossibleDeRecupererVotrePositionPour'));
    } finally {
      setLocating(false);
    }
  }

  function seePrices() {
    if (!pickupName.trim()) {
      return Alert.alert(t('screens.lieuDePriseEnChargeRequis'), t('screens.indiquezOuLeChauffeurDoitVenir'));
    }
    navigation.navigate('AvailableVehicles', {
      type: 'VOITURE',
      purpose,
      title: title || t('screens.voituresDisponibles'),
      ownerType,
      scheduledDateISO,
      pickupName: pickupName.trim(),
      destinationName: destinationName.trim() || undefined,
      pickupLat: pickupCoords?.lat,
      pickupLng: pickupCoords?.lng,
    });
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('screens.retour')}</Text></Pressable>
      <Text style={typography.display}>{t('screens.ouAllezVous')}</Text>
      <Text style={typography.bodyMuted}>{t('screens.indiquezVotreLieuDePriseEn2')}</Text>

      <Text style={styles.label}>{t('screens.lieuDePriseEnCharge')}</Text>
      <TextInput
        style={styles.input}
        placeholder={t('screens.exDomicileCentre', { v0: capital.name })}
        value={pickupName}
        onChangeText={(v) => { setPickupName(v); setPickupCoords(null); }}
        placeholderTextColor={colors.slate}
      />
      <Pressable style={styles.gpsBtn} onPress={useGPS} disabled={locating}>
        {locating ? (
          <ActivityIndicator color={colors.ocean} size="small" />
        ) : (
          <Text style={styles.gpsBtnText}>{t('screens.utiliserMaPositionActuelleGps')}</Text>
        )}
      </Pressable>

      <Text style={styles.label}>{t('screens.destinationOptionnel')}</Text>
      <TextInput
        style={styles.input}
        placeholder={t('screens.exAeroportSalleDesFetes')}
        value={destinationName}
        onChangeText={setDestinationName}
        placeholderTextColor={colors.slate}
      />

      <Pressable style={styles.pricesBtn} onPress={seePrices}>
        <Text style={styles.pricesBtnText}>{t('screens.voirLesPrix')}</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand, padding: 20, paddingTop: 60 },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
  label: { ...typography.caption, marginBottom: 6, marginTop: 22 },
  input: {
    backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderColor: colors.line, fontSize: 15, color: colors.charcoal,
  },
  gpsBtn: { alignSelf: 'flex-start', marginTop: 10, paddingVertical: 6 },
  gpsBtnText: { color: colors.ocean, fontWeight: '700', fontSize: 13 },
  pricesBtn: { backgroundColor: colors.coral, borderRadius: radius.pill, paddingVertical: 17, alignItems: 'center', marginTop: 36 },
  pricesBtnText: { ...typography.button, fontSize: 16 },
});
