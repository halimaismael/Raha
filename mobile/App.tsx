import React, { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View, ActivityIndicator, AppState, StyleSheet } from 'react-native';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import './src/i18n';
import { applyTheme } from './src/theme/colors';
import { COUNTRY_STORAGE_KEY } from './src/services/api';

// Le design dépend du pays (Comores = design d'origine, autres pays = design Raha).
// On lit donc le pays enregistré AVANT de charger les écrans : leurs styles
// sont créés au chargement et doivent déjà voir la bonne palette.
// La police du téléphone peut être très agrandie : on la plafonne pour que les
// mises en page (bannières, boutons, cartes) ne débordent jamais.
(Text as any).defaultProps = { ...((Text as any).defaultProps || {}), maxFontSizeMultiplier: 1.1 };
(TextInput as any).defaultProps = { ...((TextInput as any).defaultProps || {}), maxFontSizeMultiplier: 1.1 };

// Mises à jour (eas update) : on les vérifie au lancement et à chaque retour
// dans l'app, et on les applique tout de suite (sans attendre le prochain démarrage).
function UpdateGate({ children }: { children: React.ReactNode }) {
  const [updating, setUpdating] = useState(false);
  const busy = useRef(false);

  async function check() {
    if (__DEV__ || !Updates.isEnabled || busy.current) return;
    busy.current = true;
    try {
      const res = await Updates.checkForUpdateAsync();
      if (res.isAvailable) {
        setUpdating(true);
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
        return;
      }
    } catch { /* hors ligne : on réessaiera */ }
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
        <View style={updStyles.overlay}>
          <ActivityIndicator color="#fff" size="large" />
          <Text style={updStyles.text}>Mise à jour de Raha…</Text>
        </View>
      )}
    </>
  );
}

const updStyles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(30,21,55,0.92)', alignItems: 'center', justifyContent: 'center', gap: 14, zIndex: 99999 },
  text: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

export default function App() {
  const [Root, setRoot] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    (async () => {
      let countryId: string | null = null;
      try { countryId = await AsyncStorage.getItem(COUNTRY_STORAGE_KEY); } catch { /* défaut : Comores */ }
      applyTheme(countryId);

      const { AuthProvider } = require('./src/context/AuthContext');
      const { CountryProvider } = require('./src/context/CountryContext');
      const { NotificationsProvider } = require('./src/context/NotificationsContext');
      const RootNavigator = require('./src/navigation/RootNavigator').default;
      const ErrorBoundary = require('./src/components/ErrorBoundary').default;

      const Loaded = () => (
        <SafeAreaProvider>
          <UpdateGate>
          <ErrorBoundary>
            <CountryProvider>
              <AuthProvider>
                <NotificationsProvider>
                  <StatusBar style="dark" />
                  <RootNavigator />
                </NotificationsProvider>
              </AuthProvider>
            </CountryProvider>
          </ErrorBoundary>
          </UpdateGate>
        </SafeAreaProvider>
      );
      setRoot(() => Loaded);
    })();
  }, []);

  return Root ? <Root /> : null;
}
