import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert, TextInput, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import OsmMap, { MapMarker } from '../../components/OsmMap';
import { outingsApi, Zone, RentalVehicle, OutingKind, errMsg } from '../../services/outings';

// Création d'une sortie (seul(e) ou en groupe) : zone, moment, durée, location
// d'un vélo / d'une moto, visibilité. Le paiement de la location se fait à la prise du véhicule.
const WHEN = [
  { key: 'now', label: 'Maintenant', ms: 0 },
  { key: '1h', label: 'Dans 1 h', ms: 3600000 },
  { key: '2h', label: 'Dans 2 h', ms: 7200000 },
  { key: 'tomorrow', label: 'Demain 9 h', ms: -1 },
];

export default function OutingCreateScreen({ route, navigation }: any) {
  const kind: OutingKind = route.params.kind;
  const isMoto = kind === 'MOTO';
  const { formatMoney } = useCountry();
  const [mode, setMode] = useState<'SOLO' | 'GROUP'>(route.params.mode || 'SOLO');
  const [zones, setZones] = useState<Zone[]>([]);
  const [zoneKey, setZoneKey] = useState<string | null>(route.params.zoneKey || null);
  const [currency, setCurrency] = useState('');
  const [vehicles, setVehicles] = useState<RentalVehicle[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [when, setWhen] = useState('now');
  const [hours, setHours] = useState(1);
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [maxMembers, setMaxMembers] = useState(8);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    outingsApi.zones(kind).then((z) => {
      setZones(z.zones); setCurrency(z.currency);
      if (!zoneKey && z.zones.length) setZoneKey(z.zones[0].key);
    }).catch((e) => Alert.alert('Raha', errMsg(e))).finally(() => setLoading(false));
  }, [kind]); // eslint-disable-line

  useEffect(() => {
    if (!zoneKey) return;
    setVehicleId(null);
    outingsApi.vehicles(kind, zoneKey).then((v) => setVehicles(v.vehicles)).catch(() => setVehicles([]));
  }, [zoneKey, kind]);

  const zone = zones.find((z) => z.key === zoneKey);
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const total = vehicle ? vehicle.pricePerHourMinor * hours : 0;

  const markers: MapMarker[] = useMemo(() => vehicles.map((v) => ({
    id: v.id, lat: v.lat, lng: v.lng, kind: (isMoto ? 'moto' : 'bike') as 'moto' | 'bike', selected: v.id === vehicleId, label: v.name,
  })), [vehicles, vehicleId]);

  function startsAt(): string {
    const w = WHEN.find((x) => x.key === when)!;
    if (w.ms === -1) { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.toISOString(); }
    return new Date(Date.now() + w.ms).toISOString();
  }

  async function submit() {
    if (!zoneKey) return Alert.alert('Raha', 'Choisissez une zone.');
    setBusy(true);
    try {
      const o = await outingsApi.create({ kind, mode, zoneKey, hours, title: title.trim(), vehicleId, isPublic, maxMembers, startsAt: startsAt() });
      navigation.replace('OutingRoom', { id: o.id });
    } catch (e) { Alert.alert('Raha', errMsg(e)); } finally { setBusy(false); }
  }

  if (loading) return <View style={styles.container}><ActivityIndicator style={{ marginTop: 100 }} color={colors.ocean} /></View>;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.back}><Ionicons name="chevron-back" size={22} color={colors.charcoal} /></Pressable>
        <Text style={styles.title}>{mode === 'SOLO' ? 'Sortie en solo' : 'Sortie en groupe'}</Text>
        <View style={{ width: 38 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        <View style={styles.seg}>
          {(['SOLO', 'GROUP'] as const).map((m) => (
            <Pressable key={m} style={[styles.segItem, mode === m && styles.segOn]} onPress={() => setMode(m)}>
              <Ionicons name={m === 'SOLO' ? 'person' : 'people'} size={16} color={mode === m ? '#fff' : colors.slate} />
              <Text style={[styles.segText, mode === m && { color: '#fff' }]}>{m === 'SOLO' ? 'Seul(e)' : 'En groupe'}</Text>
            </Pressable>
          ))}
        </View>

        {mode === 'GROUP' && (
          <>
            <Text style={styles.label}>Nom de la sortie</Text>
            <TextInput value={title} onChangeText={setTitle} maxLength={60} placeholder={isMoto ? 'Ex. : Balade moto du dimanche' : 'Ex. : Tour de la corniche'} placeholderTextColor={colors.slate} style={styles.input} />
          </>
        )}

        <Text style={styles.label}>Zone</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {zones.map((z) => (
            <Pressable key={z.key} onPress={() => setZoneKey(z.key)} style={[styles.chip, zoneKey === z.key && styles.chipOn]}>
              <Text style={[styles.chipText, zoneKey === z.key && { color: '#fff' }]} numberOfLines={1}>{z.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Quand ?</Text>
        <View style={styles.wrap}>
          {WHEN.map((w) => (
            <Pressable key={w.key} onPress={() => setWhen(w.key)} style={[styles.chip, when === w.key && styles.chipOn]}>
              <Text style={[styles.chipText, when === w.key && { color: '#fff' }]}>{w.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Durée prévue</Text>
        <View style={styles.stepper}>
          <Pressable style={styles.stepBtn} onPress={() => setHours((h) => Math.max(1, h - 1))}><Ionicons name="remove" size={20} color={colors.ocean} /></Pressable>
          <Text style={styles.stepVal}>{hours} h</Text>
          <Pressable style={styles.stepBtn} onPress={() => setHours((h) => Math.min(8, h + 1))}><Ionicons name="add" size={20} color={colors.ocean} /></Pressable>
        </View>

        {mode === 'GROUP' && (
          <>
            <Text style={styles.label}>Participants maximum</Text>
            <View style={styles.stepper}>
              <Pressable style={styles.stepBtn} onPress={() => setMaxMembers((n) => Math.max(2, n - 1))}><Ionicons name="remove" size={20} color={colors.ocean} /></Pressable>
              <Text style={styles.stepVal}>{maxMembers}</Text>
              <Pressable style={styles.stepBtn} onPress={() => setMaxMembers((n) => Math.min(30, n + 1))}><Ionicons name="add" size={20} color={colors.ocean} /></Pressable>
            </View>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Sortie ouverte à tous</Text>
                <Text style={styles.switchSub}>{isPublic ? 'Visible par les autres dans la zone.' : 'Visible seulement avec votre code d\'invitation.'}</Text>
              </View>
              <Switch value={isPublic} onValueChange={setIsPublic} trackColor={{ true: colors.ocean }} />
            </View>
          </>
        )}

        <Text style={styles.label}>{isMoto ? 'Louer une moto' : 'Louer un vélo'}</Text>
        {zone && (
          <OsmMap
            style={styles.map}
            markers={markers}
            view={{ key: `${zoneKey}-${vehicles.length}`, center: { lat: zone.lat, lng: zone.lng }, zoom: 13 }}
            onMarkerPress={(id) => setVehicleId(id)}
            showZoom
          />
        )}
        <Pressable style={[styles.vRow, !vehicleId && styles.vOn]} onPress={() => setVehicleId(null)}>
          <Ionicons name="checkmark-circle" size={20} color={!vehicleId ? colors.ocean : colors.line} />
          <Text style={styles.vName}>{isMoto ? 'J\'ai ma propre moto' : 'J\'ai mon propre vélo'}</Text>
        </Pressable>
        {vehicles.length === 0 ? <Text style={styles.empty}>Aucun véhicule à louer dans cette zone pour le moment.</Text> : vehicles.map((v) => (
          <Pressable key={v.id} style={[styles.vRow, vehicleId === v.id && styles.vOn]} onPress={() => setVehicleId(v.id)}>
            <Ionicons name="checkmark-circle" size={20} color={vehicleId === v.id ? colors.ocean : colors.line} />
            <View style={{ flex: 1 }}>
              <Text style={styles.vName}>{v.name}</Text>
              <Text style={styles.vSub}>{String(v.distanceKm).replace('.', ',')} km{v.helmet ? ' · casque fourni' : ''}</Text>
            </View>
            <Text style={styles.vPrice}>{formatMoney(v.pricePerHourMinor, currency)}/h</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <Text style={styles.footLabel}>Location · {hours} h</Text>
          <Text style={styles.footPrice}>{vehicle ? formatMoney(total, currency) : 'Gratuit'}</Text>
        </View>
        <Pressable style={[styles.cta, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{mode === 'SOLO' ? 'Réserver' : 'Créer la sortie'}</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 54, paddingHorizontal: 14, paddingBottom: 6 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 18, fontWeight: '800', color: colors.charcoal },
  seg: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.line },
  segItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.ocean },
  segText: { fontWeight: '700', color: colors.slate, fontSize: 14 },
  label: { fontSize: 14.5, fontWeight: '800', color: colors.charcoal, marginTop: 18, marginBottom: 8 },
  input: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, height: 46, color: colors.charcoal },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, maxWidth: 230 },
  chipOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  chipText: { fontSize: 13, color: colors.charcoal, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, backgroundColor: colors.white, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  stepBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  stepVal: { minWidth: 50, textAlign: 'center', fontWeight: '800', color: colors.charcoal, fontSize: 15 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, backgroundColor: colors.white, borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.line },
  switchTitle: { fontWeight: '700', color: colors.charcoal, fontSize: 14 },
  switchSub: { color: colors.slate, fontSize: 12, marginTop: 2 },
  map: { height: 190, borderRadius: radius.lg, overflow: 'hidden', marginBottom: 10 },
  vRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: radius.md, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.line },
  vOn: { borderColor: colors.ocean, backgroundColor: colors.lavenderSoft },
  vName: { fontWeight: '700', color: colors.charcoal, fontSize: 14 },
  vSub: { color: colors.slate, fontSize: 12, marginTop: 1 },
  vPrice: { fontWeight: '800', color: colors.ocean, fontSize: 13.5 },
  empty: { color: colors.slate, fontSize: 13 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingBottom: 26, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  footLabel: { color: colors.slate, fontSize: 12 },
  footPrice: { color: colors.charcoal, fontWeight: '800', fontSize: 17 },
  cta: { backgroundColor: colors.ocean, borderRadius: radius.pill, paddingHorizontal: 26, paddingVertical: 15, minWidth: 150, alignItems: 'center' },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
