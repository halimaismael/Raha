import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius } from '../theme';
import { Header } from '../components/ui';
import { api } from '../services/api';

interface N { id: string; title: string; body: string; read: boolean; createdAt: string }

export default function NotificationsScreen({ navigation }: any) {
  const [items, setItems] = useState<N[] | null>(null);
  useFocusEffect(useCallback(() => { api.get('/notifications/mine').then((r) => setItems(r.data)).catch(() => setItems([])); }, []));
  async function read(n: N) {
    if (n.read) return;
    setItems((p) => (p || []).map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    api.patch(`/notifications/${n.id}/read`).catch(() => {});
  }
  return (
    <View style={s.container}>
      <Header title="Notifications" onBack={() => navigation.goBack()} />
      {items === null ? <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} /> : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={<Text style={s.empty}>Aucune notification pour le moment.</Text>}
          renderItem={({ item }) => (
            <Pressable style={[s.card, !item.read && { borderColor: colors.primary }]} onPress={() => read(item)}>
              {!item.read && <View style={s.dot} />}
              <Text style={s.title}>{item.title}</Text>
              <Text style={s.body}>{item.body}</Text>
              <Text style={s.date}>{new Date(item.createdAt).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 50 },
  card: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  dot: { position: 'absolute', top: 14, right: 14, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary },
  title: { fontSize: 15.5, fontWeight: '800', color: colors.ink },
  body: { fontSize: 14, color: colors.muted, marginTop: 4, lineHeight: 20 },
  date: { fontSize: 12, color: colors.muted, marginTop: 8 },
});
