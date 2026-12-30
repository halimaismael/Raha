import React, { useEffect, useState } from 'react';
import { Text, TextInput } from 'react-native';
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
        </SafeAreaProvider>
      );
      setRoot(() => Loaded);
    })();
  }, []);

  return Root ? <Root /> : null;
}
