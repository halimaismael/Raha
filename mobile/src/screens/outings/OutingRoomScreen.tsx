import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, FlatList, TextInput, Alert, Share, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { colors, radius } from '../../theme/colors';
import OsmMap, { MapMarker } from '../../components/OsmMap';
import { outingsApi, Outing, ChatMessage, errMsg } from '../../services/outings';

// Salle d'une sortie : carte avec les participants, kilomètres, chat de groupe
// et invitation. Les positions ne sont partagées qu'entre les membres.
function fmtKm(n: number) { return String(Math.round(n * 10) / 10).replace('.', ','); }
function fmtDur(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

export default function OutingRoomScreen({ route, navigation }: any) {
  const id: string = route.params.id;
  const [o, setO] = useState<Outing | null>(null);
  const [tab, setTab] = useState<'map' | 'chat'>('map');
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const lastMsg = useRef<string | undefined>(undefined);
  const listRef = useRef<FlatList>(null);
  const lastSent = useRef(0);

  const refresh = useCallback(async () => {
    try { setO(await outingsApi.get(id)); } catch { /* réessaie au prochain tour */ }
  }, [id]);

  const pullMessages = useCallback(async () => {
    try {
      const fresh = await outingsApi.messages(id, lastMsg.current);
      if (fresh.length) {
        lastMsg.current = fresh[fresh.length - 1].createdAt;
        setMsgs((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...fresh.filter((m) => !seen.has(m.id))];
        });
      }
    } catch { /* hors ligne : on réessaie */ }
  }, [id]);

  useEffect(() => {
    refresh(); pullMessages();
    const a = setInterval(refresh, 6000);
    const b = setInterval(pullMessages, 3500);
    const c = setInterval(() => setNow(Date.now()), 30000);
    return () => { clearInterval(a); clearInterval(b); clearInterval(c); };
  }, [refresh, pullMessages]);

  // Suivi GPS : tant que la sortie est en cours, on envoie la position
  // (le serveur additionne les kilomètres).
  const active = o?.status === 'ACTIVE' && o?.isMember;
  useEffect(() => {
    if (!active) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { Alert.alert('Raha', 'Autorisez la localisation pour compter vos kilomètres.'); return; }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 8 },
        (pos) => {
          if (cancelled) return;
          const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setMe(p);
          if (Date.now() - lastSent.current < 4000) return;
          lastSent.current = Date.now();
          outingsApi.location(id, p.lat, p.lng).then(setO).catch(() => {});
        },
      );
    })();
    return () => { cancelled = true; sub?.remove(); };
  }, [active, id]);

  async function act(fn: () => Promise<any>, after?: () => void) {
    setBusy(true);
    try { const r = await fn(); if (r && r.id) setO(r); after?.(); } catch (e) { Alert.alert('Raha', errMsg(e)); } finally { setBusy(false); }
  }

  async function send() {
    const t = text.trim();
    if (!t) return;
    setText('');
    try {
      const m = await outingsApi.send(id, t);
      lastMsg.current = m.createdAt;
      setMsgs((p) => [...p, m]);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) { setText(t); Alert.alert('Raha', errMsg(e)); }
  }

  async function invite() {
    if (!o?.inviteCode) return;
    try {
      await Share.share({ message: `Rejoins-moi pour « ${o.title} » (${o.zoneName}) sur Raha ! Dans ${o.kind === 'MOTO' ? 'Raha Moto' : 'Raha Vélos'}, entre le code ${o.inviteCode}.` });
    } catch { /* annulé */ }
  }

  const markers: MapMarker[] = useMemo(() => {
    if (!o) return [];
    const list: MapMarker[] = [];
    for (const m of o.members) {
      if (m.lat == null || m.lng == null) continue;
      if (m.isMe) { list.push({ id: m.id, lat: me?.lat ?? m.lat, lng: me?.lng ?? m.lng, kind: 'me', label: 'Moi' }); continue; }
      list.push({ id: m.id, lat: m.lat, lng: m.lng, kind: 'car', label: m.name.split(' ')[0] });
    }
    if (!list.length) list.push({ id: 'zone', lat: o.zoneLat, lng: o.zoneLng, kind: 'dropoff', label: o.zoneName });
    return list;
  }, [o, me]);

  if (!o) return <View style={styles.container}><ActivityIndicator style={{ marginTop: 100 }} color={colors.ocean} /></View>;

  const mine = o.members.find((m) => m.isMe);
  const started = o.startedAt ? new Date(o.startedAt).getTime() : null;
  const ended = o.finishedAt ? new Date(o.finishedAt).getTime() : null;
  const elapsed = started ? (ended || now) - started : 0;
  const canStart = o.isMember && o.status === 'PLANNED' && (o.mode === 'SOLO' || o.isHost);
  const canFinish = o.isMember && o.status === 'ACTIVE' && (o.isHost || o.mode === 'SOLO');
  const canLeave = o.isMember && !o.isHost && o.mode === 'GROUP' && o.status !== 'DONE';
  const canCancel = o.isMember && o.isHost && o.status !== 'DONE' && o.status !== 'CANCELLED';
  const mapPoints = markers.map((m) => ({ lat: m.lat, lng: m.lng }));

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.back}><Ionicons name="chevron-back" size={22} color={colors.charcoal} /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title} numberOfLines={1}>{o.title}</Text>
          <Text style={styles.sub} numberOfLines={1}>{o.zoneName} · {o.status === 'ACTIVE' ? 'En cours' : o.status === 'PLANNED' ? 'Prévue' : o.status === 'DONE' ? 'Terminée' : 'Annulée'}</Text>
        </View>
        {o.mode === 'GROUP' && o.isMember ? (
          <Pressable onPress={invite} hitSlop={10} style={styles.back}><Ionicons name="person-add" size={18} color={colors.ocean} /></Pressable>
        ) : <View style={{ width: 38 }} />}
      </View>

      <View style={styles.seg}>
        {(['map', 'chat'] as const).map((k) => (
          <Pressable key={k} style={[styles.segItem, tab === k && styles.segOn]} onPress={() => setTab(k)}>
            <Ionicons name={k === 'map' ? 'map' : 'chatbubbles'} size={15} color={tab === k ? '#fff' : colors.slate} />
            <Text style={[styles.segText, tab === k && { color: '#fff' }]}>{k === 'map' ? 'Carte' : 'Discussion'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'map' ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
          <OsmMap
            style={styles.map}
            markers={markers}
            view={{ key: `${o.id}-${markers.length}`, fit: mapPoints.length > 1 ? mapPoints : undefined, center: mapPoints.length === 1 ? mapPoints[0] : undefined, zoom: 14, padding: { top: 40, bottom: 40, left: 40, right: 40 } }}
            showZoom
          />
          <View style={styles.statsRow}>
            <View style={styles.stat}><Text style={styles.statNum}>{fmtKm(mine?.distanceKm || 0)}</Text><Text style={styles.statLabel}>mes km</Text></View>
            {o.mode === 'GROUP' && <View style={styles.stat}><Text style={styles.statNum}>{fmtKm(o.totalKm)}</Text><Text style={styles.statLabel}>km du groupe</Text></View>}
            <View style={styles.stat}><Text style={styles.statNum}>{started ? fmtDur(elapsed) : '—'}</Text><Text style={styles.statLabel}>durée</Text></View>
          </View>

          {o.isMember && o.inviteCode && o.mode === 'GROUP' && (
            <Pressable style={styles.codeBox} onPress={invite}>
              <View style={{ flex: 1 }}>
                <Text style={styles.codeLabel}>Code d'invitation</Text>
                <Text style={styles.code}>{o.inviteCode}</Text>
              </View>
              <Ionicons name="share-social" size={20} color={colors.ocean} />
            </Pressable>
          )}

          <Text style={styles.section}>{o.mode === 'GROUP' ? `Participants (${o.memberCount}/${o.maxMembers})` : 'Ma sortie'}</Text>
          {o.members.map((m) => (
            <View key={m.id} style={styles.member}>
              <View style={[styles.avatar, m.isMe && { backgroundColor: colors.ocean }]}><Text style={[styles.avatarText, m.isMe && { color: '#fff' }]}>{m.name.charAt(0)}</Text></View>
              <Text style={styles.memberName} numberOfLines={1}>{m.name}{m.isMe ? ' (moi)' : ''}</Text>
              <Text style={styles.memberKm}>{fmtKm(m.distanceKm)} km</Text>
            </View>
          ))}

          <View style={styles.actions}>
            {canStart && <Btn label="Démarrer la sortie" icon="play" onPress={() => act(() => outingsApi.start(id))} busy={busy} />}
            {canFinish && <Btn label="Terminer la sortie" icon="flag" color={colors.coral} onPress={() => Alert.alert('Terminer ?', 'La sortie sera clôturée pour tout le monde.', [{ text: 'Non' }, { text: 'Terminer', onPress: () => act(() => outingsApi.finish(id)) }])} busy={busy} />}
            {o.isMember && o.status === 'ACTIVE' && !canFinish && <Btn label="Terminer ma sortie" icon="flag" color={colors.coral} onPress={() => act(() => outingsApi.finish(id))} busy={busy} />}
            {canLeave && <Btn label="Quitter la sortie" icon="exit-outline" color={colors.slate} onPress={() => act(() => outingsApi.cancel(id), () => navigation.goBack())} busy={busy} />}
            {canCancel && <Btn label="Annuler la sortie" icon="close-circle-outline" color={colors.slate} onPress={() => Alert.alert('Annuler ?', 'Les participants seront prévenus.', [{ text: 'Non' }, { text: 'Annuler la sortie', style: 'destructive', onPress: () => act(() => outingsApi.cancel(id), () => navigation.goBack()) }])} busy={busy} />}
            {!o.isMember && <Btn label="Rejoindre" icon="enter-outline" onPress={() => act(() => outingsApi.join(id))} busy={busy} />}
          </View>
        </ScrollView>
      ) : !o.isMember ? (
        <Text style={styles.empty}>Rejoignez la sortie pour discuter avec le groupe.</Text>
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={msgs}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 14, paddingBottom: 8 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={<Text style={styles.empty}>Dites bonjour au groupe 👋</Text>}
            renderItem={({ item }) => item.system ? (
              <Text style={styles.system}>{item.text}</Text>
            ) : (
              <View style={[styles.bubbleWrap, item.isMe && { alignItems: 'flex-end' }]}>
                {!item.isMe && <Text style={styles.author}>{item.authorName}</Text>}
                <View style={[styles.bubble, item.isMe ? styles.bubbleMe : styles.bubbleOther]}>
                  <Text style={[styles.bubbleText, item.isMe && { color: '#fff' }]}>{item.text}</Text>
                </View>
              </View>
            )}
          />
          <View style={styles.inputBar}>
            <TextInput value={text} onChangeText={setText} placeholder="Écrire un message…" placeholderTextColor={colors.slate} style={styles.chatInput} maxLength={500} multiline />
            <Pressable style={styles.sendBtn} onPress={send}><Ionicons name="send" size={18} color="#fff" /></Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

function Btn({ label, icon, onPress, busy, color }: { label: string; icon: any; onPress: () => void; busy: boolean; color?: string }) {
  return (
    <Pressable style={[styles.btn, { backgroundColor: color || colors.ocean }, busy && { opacity: 0.6 }]} onPress={onPress} disabled={busy}>
      <Ionicons name={icon} size={18} color="#fff" />
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 54, paddingHorizontal: 14, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 16.5, fontWeight: '800', color: colors.charcoal },
  sub: { fontSize: 12, color: colors.slate, marginTop: 1 },
  seg: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.white, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.line },
  segItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.ocean },
  segText: { fontWeight: '700', color: colors.slate, fontSize: 13.5 },
  map: { height: 250, marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden' },
  statsRow: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginTop: 12 },
  stat: { flex: 1, backgroundColor: colors.onyx, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' },
  statNum: { color: '#fff', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#CFC8EA', fontSize: 11, marginTop: 2 },
  codeBox: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 12, backgroundColor: colors.lavender, borderRadius: radius.md, padding: 12 },
  codeLabel: { color: colors.slate, fontSize: 12 },
  code: { color: colors.ocean, fontWeight: '800', fontSize: 18, letterSpacing: 1, marginTop: 2 },
  section: { marginHorizontal: 16, marginTop: 18, marginBottom: 8, fontSize: 15, fontWeight: '800', color: colors.charcoal },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.white, borderRadius: radius.md, padding: 10, borderWidth: 1, borderColor: colors.line },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800', color: colors.ocean },
  memberName: { flex: 1, fontWeight: '600', color: colors.charcoal, fontSize: 14 },
  memberKm: { fontWeight: '800', color: colors.ocean, fontSize: 13.5 },
  actions: { marginHorizontal: 16, marginTop: 14, gap: 10 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: radius.pill },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14.5 },
  empty: { color: colors.slate, textAlign: 'center', marginTop: 40, paddingHorizontal: 30 },
  system: { textAlign: 'center', color: colors.slate, fontSize: 12, marginVertical: 8 },
  bubbleWrap: { marginBottom: 8, alignItems: 'flex-start' },
  author: { fontSize: 11.5, color: colors.slate, marginBottom: 2, marginLeft: 6 },
  bubble: { maxWidth: '82%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18 },
  bubbleMe: { backgroundColor: colors.ocean, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: colors.white, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.line },
  bubbleText: { color: colors.charcoal, fontSize: 14.5 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, paddingBottom: 24, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  chatInput: { flex: 1, maxHeight: 100, backgroundColor: colors.sand, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, color: colors.charcoal },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.ocean, alignItems: 'center', justifyContent: 'center' },
});
