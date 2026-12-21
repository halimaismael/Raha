import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Linking } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { MAP_PROVIDER } from '../../constants/map';
import { colors, radius, typography } from '../../theme/colors';
import { getSocket, joinTripRoom, leaveTripRoom } from '../../services/socket';
import { api } from '../../services/api';
import { Booking } from '../../types';
import { useCountry } from '../../context/CountryContext';
import { useTranslation } from 'react-i18next';

export default function TripTrackingScreen({ route }: any) {
  const { t } = useTranslation();
  const { booking }: { booking: Booking } = route.params;
  const trip = booking.trip;
  const mapRef = useRef<MapView>(null);
  // Centre par défaut : la carte du pays choisi
  const { country } = useCountry();

  // booking.agency est absent pour un véhicule de chauffeur indépendant — on
  // retombe alors sur le nom/téléphone du chauffeur (indépendant ou
  // d'agence) assigné à la course. Accéder directement à booking.agency.name
  // ferait planter l'écran (page blanche) dès qu'il n'y a pas d'agence.
  const ownerName = booking.agency?.name
    || (booking.independentDriver ? `${booking.independentDriver.firstName} ${booking.independentDriver.lastName}` : null)
    || booking.driver?.name
    || t('screens.votreChauffeur');
  const contactPhone = booking.driver?.phone || booking.independentDriver?.phone || booking.agency?.phone || null;

  const [vehiclePosition, setVehiclePosition] = useState<{ lat: number; lng: number } | null>(null);
  const [etaMinutes, setEtaMinutes] = useState<number | null>(null);

  useEffect(() => {
    if (!trip) return;
    joinTripRoom(trip.id);

    // Récupère la dernière position connue au chargement
    api.get(`/tracking/${trip.id}/last`).then(({ data }) => {
      if (data) setVehiclePosition({ lat: data.lat, lng: data.lng });
    }).catch(() => {});

    const socket = getSocket();
    const onLocationUpdate = (ping: { lat: number; lng: number }) => {
      setVehiclePosition({ lat: ping.lat, lng: ping.lng });
    };
    socket.on('location:update', onLocationUpdate);

    return () => {
      leaveTripRoom(trip.id);
      socket.off('location:update', onLocationUpdate);
    };
  }, [trip?.id]);

  const origin = trip ? { latitude: trip.originLat, longitude: trip.originLng } : null;
  const destination = trip ? { latitude: trip.destinationLat, longitude: trip.destinationLng } : null;

  const initialRegion = origin
    ? { latitude: origin.latitude, longitude: origin.longitude, latitudeDelta: 0.15, longitudeDelta: 0.15 }
    : country.map;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        provider={MAP_PROVIDER}
        initialRegion={initialRegion}
      >
        {origin && <Marker coordinate={origin} title={t('screens.depart')} pinColor={colors.coral} />}
        {destination && <Marker coordinate={destination} title={t('screens.arrivee')} pinColor={colors.ocean} />}
        {origin && destination && (
          <Polyline coordinates={[origin, destination]} strokeColor={colors.lagoon} strokeWidth={4} lineDashPattern={[8, 6]} />
        )}
        {vehiclePosition && (
          <Marker coordinate={{ latitude: vehiclePosition.lat, longitude: vehiclePosition.lng }} title={t('screens.votreVehicule')} >
            <View style={styles.vehicleMarker}>
              <Text style={{ fontSize: 18 }}>🚐</Text>
            </View>
          </Marker>
        )}
      </MapView>

      <View style={styles.topCard}>
        <View style={styles.statusRow}>
          <View style={styles.liveDot} />
          <Text style={styles.statusText}>
            {vehiclePosition ? t('screens.vehiculeEnApprocheSuiviEnDirect') : t('screens.enAttenteDeLaPositionDu')}
          </Text>
        </View>
        <Text style={typography.h2}>{ownerName}</Text>
        <Text style={typography.bodyMuted}>
          {trip ? `${trip.originName} → ${trip.destinationName}` : t('screens.coursePrivee')}
        </Text>
      </View>

      <View style={styles.bottomCard}>
        <View style={styles.driverRow}>
          <View style={styles.driverAvatar}><Text style={{ fontSize: 22 }}>👤</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={typography.h2}>{booking.vehicle.brand} {booking.vehicle.model}</Text>
            <Text style={typography.bodyMuted}>{t('screens.refReservation')}{' '}{booking.reference}</Text>
          </View>
          {!!contactPhone && (
            <Pressable style={styles.callBtn} onPress={() => Linking.openURL(`tel:${contactPhone}`)}>
              <Text style={styles.callBtnText}>📞</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  topCard: {
    position: 'absolute', top: 55, left: 16, right: 16, backgroundColor: colors.white,
    borderRadius: radius.lg, padding: 16, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 12, elevation: 4,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginRight: 8 },
  statusText: { fontSize: 12, fontWeight: '700', color: colors.success },
  bottomCard: { position: 'absolute', bottom: 30, left: 16, right: 16, backgroundColor: colors.white, borderRadius: radius.lg, padding: 16, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  driverRow: { flexDirection: 'row', alignItems: 'center' },
  driverAvatar: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.sandDeep, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  callBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lagoon, alignItems: 'center', justifyContent: 'center' },
  callBtnText: { fontSize: 18 },
  vehicleMarker: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.coral },
});
