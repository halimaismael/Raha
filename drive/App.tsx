import React, { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View, ActivityIndicator, AppState, StyleSheet, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './src/theme';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import WelcomeScreen from './src/screens/WelcomeScreen';
import JoinScreen from './src/screens/JoinScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import TermsScreen from './src/screens/TermsScreen';
import TrackingScreen from './src/screens/TrackingScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import ApprovedScreen from './src/screens/ApprovedScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import RidesScreen from './src/screens/RidesScreen';
import WalletScreen from './src/screens/WalletScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';

(Text as any).defaultProps = { ...((Text as any).defaultProps || {}), maxFontSizeMultiplier: 1.1 };
(TextInput as any).defaultProps = { ...((TextInput as any).defaultProps || {}), maxFontSizeMultiplier: 1.1 };

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const TAB_ICONS: Record<string, [any, any]> = {
  Accueil: ['home', 'home-outline'], Courses: ['car', 'car-outline'], Portefeuille: ['wallet', 'wallet-outline'], Profil: ['person', 'person-outline'],
};

function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        tabBarStyle: { position: 'absolute', left: 14, right: 14, bottom: 14, height: 66, borderRadius: 30, backgroundColor: colors.white, borderTopWidth: 0, paddingBottom: 8, paddingTop: 8, shadowColor: '#4A22B8', shadowOpacity: 0.15, shadowRadius: 16, elevation: 10 },
        tabBarIcon: ({ focused, color }) => <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={24} color={color} />,
      })}
    >
      <Tabs.Screen name="Accueil" component={DashboardScreen} />
      <Tabs.Screen name="Courses" component={RidesScreen} />
      <Tabs.Screen name="Portefeuille" component={WalletScreen} />
      <Tabs.Screen name="Profil" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

function Root() {
  const { loading, token, driver, application } = useAuth();
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    if (!driver) { setSeen(null); return; }
    AsyncStorage.getItem(`@raha_drive_approved_seen:${driver.id}`).then((v) => setSeen(v === '1'));
  }, [driver?.id]);

  if (loading) return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;

  const opts = { headerShown: false, animation: 'slide_from_right' as const };

  if (!token || !driver) {
    return (
      <Stack.Navigator screenOptions={opts}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Join" component={JoinScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="Terms" component={TermsScreen} />
      </Stack.Navigator>
    );
  }

  if (driver.status === 'APPROVED') {
    if (seen === null) return <View style={s.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
    if (!seen && application?.status === 'APPROVED') {
      return <ApprovedScreen onContinue={() => { AsyncStorage.setItem(`@raha_drive_approved_seen:${driver.id}`, '1'); setSeen(true); }} />;
    }
    return (
      <Stack.Navigator screenOptions={opts}>
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Documents" component={DocumentsScreen} />
        <Stack.Screen name="Terms" component={TermsScreen} />
      </Stack.Navigator>
    );
  }

  const draft = !application || application.status === 'DRAFT';
  return (
    <Stack.Navigator screenOptions={opts} initialRouteName={draft ? 'Signup' : 'Tracking'}>
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Tracking" component={TrackingScreen} />
      <Stack.Screen name="Documents" component={DocumentsScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
    </Stack.Navigator>
  );
}

// Mises à jour (eas update) : vérifiées au lancement et au retour dans l'app, appliquées tout de suite.
function UpdateGate({ children }: { children: React.ReactNode }) {
  const [updating, setUpdating] = useState(false);
  const busy = useRef(false);
  async function check() {
    if (__DEV__ || !Updates.isEnabled || busy.current) return;
    busy.current = true;
    try {
      const res = await Updates.checkForUpdateAsync();
      if (res.isAvailable) { setUpdating(true); await Updates.fetchUpdateAsync(); await Updates.reloadAsync(); return; }
    } catch { /* hors ligne */ }
    setUpdating(false);
    busy.current = false;
  }
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => sub.remove();
  }, []);
  return (
    <>
      {children}
      {updating && (
        <View style={s.overlay}><ActivityIndicator color="#fff" size="large" /><Text style={s.overlayText}>Mise à jour de Raha Drive…</Text></View>
      )}
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <UpdateGate>
        <AuthProvider>
          <StatusBar style="dark" />
          <NavigationContainer>
            <Root />
          </NavigationContainer>
        </AuthProvider>
      </UpdateGate>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(30,21,55,0.92)', alignItems: 'center', justifyContent: 'center', gap: 14, zIndex: 99999 },
  overlayText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
