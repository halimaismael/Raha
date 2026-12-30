import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert, TextInput, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius } from '../../theme/colors';
import { outingsApi, Zone, Outing, OutingStats, OutingKind, errMsg } from '../../services/outings';

// Raha Vélos / Raha Moto : choix de la zone, sorties de groupe à rejoindre,
// mes sorties et mes kilomètres.
export default function OutingsHomeScreen({ route, navigation }: any) {
  const kind: OutingKind = route.params?.key === 'MOTO' ? 'MOTO' : 'BIKE';
  const isMoto = kind === 'MOTO';
  const [zones, setZones] = useState<Zone[]>([]);
  const [zoneKey, setZoneKey] = useState<string | null>(null);
  const [open, setOpen] = useState<Outing[]>([]);
  const [mine, setMine] = useState<Outing[]>([]);
  const [stats, setStats] = useState<OutingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (zk?: string | null) => {
    try {
      const [z, o, m] = await Promise.all([
        outingsApi.zones(kind),
        outingsApi.open(kind, zk || undefined),
        outingsApi.mine(),
      ]);
      setZones(z.zones);
      setOpen(o);
      setMine(m.outings.filter((x) => x.kind === kind));
      setStats(m.stats);
      if (!zk && !zoneKey && z.zones.length) setZoneKey(z.zones[0].key);
    } catch (e) { Alert.alert('Raha', errMsg(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [kind, zoneKey]);

  useFocusEffect(useCallback(() => { load(zoneKey); }, [load, zoneKey]));

  async function join(o: Outing) {
    setBusy(true);
    try {
      const r = await outingsApi.join(o.id);
      navigation.navigate('OutingRoom', { id: r.id });
    } catch (e) { Alert.alert('Raha', errMsg(e)); } finally { setBusy(false); }
  }

  async function joinByCode() {
    const c = code.trim();
    if (!c) return;
    setBusy(true);
    try {
      const r = await outingsApi.join(c.toUpperCase());
      setCode('');
      navigation.navigate('OutingRoom', { id: r.id });
    } catch (e) { Alert.alert('Raha', errMsg(e)); } finally { setBusy(false); }
  }

  const zone = zones.find((z) => z.key === zoneKey);
  const accent = colors.ocean;
  const activeMine = mine.filter((m) => m.status === 'ACTIVE' || m.status === 'PLANNED');
  const doneMine = mine.filter((m) => m.status === 'DONE');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.charcoal} />
        </Pressable>
        <Text style={styles.title}>{isMoto ? 'Raha Moto' : 'Raha Vélos'}</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={accent} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(zoneKey); }} />}
        >
          {/* Mes kilomètres */}
          <View style={styles.statsCard}>
            <View style={styles.statBox}><Text style={styles.statNum}>{stats ? String(stats.totalKm).replace('.', ',') : '0'}</Text><Text style={styles.statLabel}>km parcourus</Text></View>
            <View style={styles.statSep} />
            <View style={styles.statBox}><Text style={styles.statNum}>{stats?.outings ?? 0}</Text><Text style={styles.statLabel}>sorties</Text></View>
            <View style={styles.statSep} />
            <View style={styles.statBox}><Text style={styles.statNum}>{String(isMoto ? stats?.motoKm ?? 0 : stats?.bikeKm ?? 0).replace('.', ',')}</Text><Text style={styles.statLabel}>km {isMoto ? 'moto' : 'vélo'}</Text></View>
          </View>

          {/* Zones */}
          <Text style={styles.section}>Choisissez une zone</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {zones.map((z) => (
              <Pressable key={z.key} onPress={() => setZoneKey(z.key)} style={[styles.chip, zoneKey === z.key && { backgroundColor: accent, borderColor: accent }]}>
                <Ionicons name="location-outline" size={14} color={zoneKey === z.key ? '#fff' : colors.slate} />
                <Text style={[styles.chipText, zoneKey === z.key && { color: '#fff' }]} numberOfLines={1}>{z.name}</Text>
                {z.outings > 0 && <View style={styles.chipBadge}><Text style={styles.chipBadgeText}>{z.outings}</Text></View>}
              </Pressable>
            ))}
          </ScrollView>

          {/* Créer */}
          <View style={styles.createRow}>
            <Pressable style={[styles.createBtn, { backgroundColor: accent }]} onPress={() => navigation.navigate('OutingCreate', { kind, zoneKey, mode: 'SOLO' })}>
              <Ionicons name="person" size={18} color="#fff" />
              <Text style={styles.createText}>Seul(e)</Text>
            </Pressable>
            <Pressable style={[styles.createBtn, { backgroundColor: colors.onyx }]} onPress={() => navigation.navigate('OutingCreate', { kind, zoneKey, mode: 'GROUP' })}>
              <Ionicons name="people" size={18} color="#fff" />
              <Text style={styles.createText}>En groupe</Text>
            </Pressable>
          </View>

          {/* En cours */}
          {activeMine.length > 0 && (
            <>
              <Text style={styles.section}>Mes sorties en cours</Text>
              {activeMine.map((o) => <OutingCard key={o.id} o={o} mine onPress={() => navigation.navigate('OutingRoom', { id: o.id })} />)}
            </>
          )}

          {/* Sorties ouvertes */}
          <Text style={styles.section}>Sorties de groupe{zone ? ` · ${zone.name}` : ''}</Text>
          {open.filter((o) => !o.isMember).length === 0 ? (
            <Text style={styles.empty}>Aucune sortie ouverte dans cette zone. Créez la première et invitez vos amis !</Text>
          ) : open.filter((o) => !o.isMember).map((o) => (
            <OutingCard key={o.id} o={o} onPress={() => join(o)} actionLabel="Rejoindre" disabled={busy} />
          ))}

          {/* Code d'invitation */}
          <Text style={styles.section}>J'ai un code d'invitation</Text>
          <View style={styles.codeRow}>
            <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="RAHA-XXXXXX" placeholderTextColor={colors.slate} style={styles.codeInput} />
            <Pressable style={[styles.codeBtn, { backgroundColor: accent }]} onPress={joinByCode} disabled={busy}>
              <Text style={styles.createText}>Rejoindre</Text>
            </Pressable>
          </View>

          {doneMine.length > 0 && (
            <>
              <Text style={styles.section}>Historique</Text>
              {doneMine.map((o) => <OutingCard key={o.id} o={o} mine onPress={() => navigation.navigate('OutingRoom', { id: o.id })} />)}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function OutingCard({ o, onPress, actionLabel, mine, disabled }: { o: Outing; onPress: () => void; actionLabel?: string; mine?: boolean; disabled?: boolean }) {
  const me = o.members.find((m) => m.isMe);
  const statusLabel = o.status === 'ACTIVE' ? 'En cours' : o.status === 'PLANNED' ? 'Prévue' : o.status === 'DONE' ? 'Terminée' : 'Annulée';
  return (
    <Pressable style={styles.card} onPress={onPress} disabled={disabled}>
      <View style={styles.cardIcon}>
        <Ionicons name={o.mode === 'SOLO' ? 'person' : 'people'} size={20} color={colors.ocean} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle} numberOfLines={1}>{o.title}</Text>
        <Text style={styles.cardSub} numberOfLines={1}>{o.zoneName} · {statusLabel}</Text>
        <Text style={styles.cardSub} numberOfLines={1}>
          {o.mode === 'GROUP' ? `${o.memberCount}/${o.maxMembers} participants · ` : ''}
          {mine ? `${String(me?.distanceKm ?? 0).replace('.', ',')} km` : `${String(o.totalKm).replace('.', ',')} km du groupe`}
        </Text>
        {!mine && o.members.length > 0 && (
          <Text style={styles.cardNames} numberOfLines={1}>{o.members.map((m) => m.name.split(' ')[0]).join(', ')}</Text>
        )}
      </View>
      {actionLabel ? (
        <View style={[styles.joinBtn, { backgroundColor: colors.ocean }]}><Text style={styles.joinText}>{actionLabel}</Text></View>
      ) : <Ionicons name="chevron-forward" size={18} color={colors.slate} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 54, paddingHorizontal: 14, paddingBottom: 6 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 19, fontWeight: '800', color: colors.charcoal },
  statsCard: { flexDirection: 'row', backgroundColor: colors.onyx, borderRadius: radius.lg, paddingVertical: 16, alignItems: 'center' },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { color: '#fff', fontSize: 22, fontWeight: '800' },
  statLabel: { color: '#CFC8EA', fontSize: 11.5, marginTop: 2 },
  statSep: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.18)' },
  section: { fontSize: 15.5, fontWeight: '800', color: colors.charcoal, marginTop: 20, marginBottom: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, maxWidth: 220 },
  chipText: { fontSize: 13, color: colors.charcoal, fontWeight: '600', flexShrink: 1 },
  chipBadge: { backgroundColor: colors.coral, borderRadius: 9, minWidth: 18, height: 18, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  chipBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  createRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  createBtn: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: radius.md },
  createText: { color: '#fff', fontWeight: '700', fontSize: 14.5 },
  empty: { color: colors.slate, fontSize: 13.5, lineHeight: 19 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.lg, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: colors.charcoal },
  cardSub: { fontSize: 12.5, color: colors.slate, marginTop: 1 },
  cardNames: { fontSize: 12, color: colors.ocean, marginTop: 2 },
  joinBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  joinText: { color: '#fff', fontWeight: '700', fontSize: 12.5 },
  codeRow: { flexDirection: 'row', gap: 8 },
  codeInput: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, height: 46, color: colors.charcoal, fontWeight: '600' },
  codeBtn: { paddingHorizontal: 16, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
