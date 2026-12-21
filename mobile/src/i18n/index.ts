import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import fr from './locales/fr';
import en from './locales/en';
import ar from './locales/ar';
import es from './locales/es';
import pt from './locales/pt';
// Courses à la demande (type Uber/Bolt) : textes rangés sous la clé "ride"
import rideFr from './ride/fr';
import rideEn from './ride/en';
import rideAr from './ride/ar';
import rideEs from './ride/es';
import ridePt from './ride/pt';

// Traductions de l'app (i18next). La langue suit par défaut celle du pays
// choisi (Country.defaultLocale), et peut être changée dans le profil.
// L'arabe s'écrit de droite à gauche : voir applyLanguage().

export const SUPPORTED_LANGUAGES = ['fr', 'en', 'ar', 'es', 'pt'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];
const RTL_LANGUAGES = ['ar'];
export const LANGUAGE_STORAGE_KEY = '@raha_language';

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: { ...fr, ride: rideFr } },
    en: { translation: { ...en, ride: rideEn } },
    ar: { translation: { ...ar, ride: rideAr } },
    es: { translation: { ...es, ride: rideEs } },
    pt: { translation: { ...pt, ride: ridePt } },
  },
  lng: 'fr',
  // Langue manquante : l'arabe retombe sur le français (Comores), les
  // autres langues (italien, allemand...) sur l'anglais puis le français.
  fallbackLng: { ar: ['fr'], default: ['en', 'fr'] },
  interpolation: { escapeValue: false },
  compatibilityJSON: 'v3',
  returnNull: false,
});

// Langue réellement utilisable par l'app pour un code donné ("it" -> "en")
export function resolveLanguage(code?: string | null): AppLanguage {
  const short = (code || '').slice(0, 2).toLowerCase();
  if ((SUPPORTED_LANGUAGES as readonly string[]).includes(short)) return short as AppLanguage;
  return short ? 'en' : 'fr';
}

export function isRTL(lang: string) {
  return RTL_LANGUAGES.includes(lang);
}

// Change la langue. Retourne true si le sens de lecture (gauche↔droite) a
// changé : React Native ne l'applique qu'après un redémarrage de l'app.
export async function applyLanguage(code: string, { persist = true } = {}): Promise<boolean> {
  const lang = resolveLanguage(code);
  await i18n.changeLanguage(lang);
  if (persist) await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  const rtl = isRTL(lang);
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
}

// Redémarre l'app pour appliquer un changement de sens de lecture.
export async function reloadApp() {
  try {
    await Updates.reloadAsync();
  } catch {
    // En développement (Expo Go), recharger manuellement l'app.
  }
}

export async function getSavedLanguage(): Promise<string | null> {
  return AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
}

// Langue du téléphone (ex : "fr-KM" -> "fr"), sans module natif supplémentaire.
export function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'fr';
  } catch {
    return 'fr';
  }
}

// Pays déduit de la langue du téléphone (ex : "fr-KM" -> "KM"), ou null.
export function deviceRegion(): string | null {
  const match = /[-_]([A-Za-z]{2})\b/.exec(deviceLocale());
  return match ? match[1].toUpperCase() : null;
}

export default i18n;
