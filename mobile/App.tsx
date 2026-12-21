import React from 'react';
import { StatusBar } from 'expo-status-bar';
import './src/i18n';
import { AuthProvider } from './src/context/AuthContext';
import { CountryProvider } from './src/context/CountryContext';
import RootNavigator from './src/navigation/RootNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <CountryProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AuthProvider>
      </CountryProvider>
    </ErrorBoundary>
  );
}
