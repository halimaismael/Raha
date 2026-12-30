import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import { getSocket, joinUserRoom } from '../services/socket';
import { useAuth } from './AuthContext';

// Notifications dans l'app : bannière en haut de l'écran quand une
// notification arrive (réservation, course demandée, course confirmée…)
// et compteur de non lues pour la cloche de l'accueil.
interface Ctx { unread: number; refresh: () => void; markAllLocalRead: () => void }
const NotificationsCtx = createContext<Ctx>({ unread: 0, refresh: () => {}, markAllLocalRead: () => {} });
export const useNotifications = () => useContext(NotificationsCtx);

interface Notif { id?: string; title: string; body: string }

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth() as any;
  const insets = useSafeAreaInsets();
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<Notif | null>(null);
  const slide = useRef(new Animated.Value(-140)).current;
  const timer = useRef<any>(null);

  const refresh = useCallback(() => {
    if (!user?.id) { setUnread(0); return; }
    api.get('/notifications/mine')
      .then(({ data }) => setUnread((data || []).filter((n: any) => !n.read).length))
      .catch(() => {});
  }, [user?.id]);

  const hide = useCallback(() => {
    Animated.timing(slide, { toValue: -140, duration: 220, useNativeDriver: true }).start(() => setToast(null));
  }, [slide]);

  useEffect(() => {
    if (!user?.id) return;
    refresh();
    const s = getSocket();
    const join = () => joinUserRoom(user.id);
    join();
    s.on('connect', join);
    const onNew = (n: Notif) => {
      setUnread((u) => u + 1);
      setToast(n);
      slide.setValue(-140);
      Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(hide, 5000);
    };
    s.on('notification:new', onNew);
    const poll = setInterval(refresh, 30000);
    return () => {
      s.off('connect', join);
      s.off('notification:new', onNew);
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [user?.id, refresh, hide, slide]);

  return (
    <NotificationsCtx.Provider value={{ unread, refresh, markAllLocalRead: () => setUnread(0) }}>
      {children}
      {toast && (
        <Animated.View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: slide }] }]}>
          <Pressable style={styles.card} onPress={hide}>
            <View style={styles.icon}><Ionicons name="notifications" size={18} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{toast.title}</Text>
              <Text style={styles.body} numberOfLines={2}>{toast.body}</Text>
            </View>
          </Pressable>
        </Animated.View>
      )}
    </NotificationsCtx.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 9999, elevation: 20 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1F1B2E', borderRadius: 16, padding: 12, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#7C3AED', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontWeight: '700', fontSize: 14 },
  body: { color: '#D9D6E6', fontSize: 12.5, marginTop: 1 },
});
