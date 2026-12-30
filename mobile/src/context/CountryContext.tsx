import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { api, COUNTRY_STORAGE_KEY } from '../services/api';
import { CountryConfig, CountrySummary } from '../types';
import { FALLBACK_COUNTRY, DEFAULT_COUNTRY_ID } from '../constants/countryFallback';
import i18n, { applyLanguage, getSavedLanguage, reloadApp, resolveLanguage } from '../i18n';
import { formatMoney as formatMoneyRaw, toMinor as toMinorRaw, fromMinor as fromMinorRaw, currencyDecimals } from '../utils/money';
import { isMayaTheme, themeIsMayaFor } from '../theme/colors';
import { formatDate as formatDateRaw, formatTime as formatTimeRaw } from '../utils/date';

// Le pays est l'élément central de l'app : carte, devise, météo, indicatif
// téléphonique, services proposés, langue par défaut... tout vient de la
// configuration du pays choisi (chargée depuis GET /api/countries/:id).

const CONFIG_CACHE_KEY = '@raha_country_config';
const LEGACY_SESSION_KEYS = ['@raha_session', '@comoro_move_user'];

interface CountryContextValue {
  ready: boolean;
  // true au premier lancement : l'usager doit choisir son pays
  needsSelection: boolean;
  country: CountryConfig;
  countries: CountrySummary[];
  loadCountries: () => Promise<CountrySummary[]>;
  selectCountry: (id: string) => Promise<void>;
  language: string;
  setLanguage: (lang: string) => Promise<void>;
  // Helpers liés au pays courant
  formatMoney: (amountMinor: number, currency?: string) => string;
  toMinor: (input: string | number) => number | null;
  fromMinor: (amountMinor: number) => number;
  formatDate: (value: string | Date, options?: Intl.DateTimeFormatOptions) => string;
  formatTime: (value: string | Date) => string;
  capital: { name: string; lat: number; lng: number };
}

const CountryContext = createContext<CountryContextValue | undefined>(undefined);

async function fetchConfig(id: string): Promise<CountryConfig | null> {
  try {
    const { data } = await api.get(`/countries/${id}`, { headers: { 'X-Country': id } });
    return data as CountryConfig;
  } catch {
    return null; // hors ligne, ou backend pas encore multi-pays
  }
}

export function CountryProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [needsSelection, setNeedsSelection] = useState(false);
  const [country, setCountry] = useState<CountryConfig>(FALLBACK_COUNTRY);
  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [language, setLanguageState] = useState(i18n.language || 'fr');

  useEffect(() => {
    (async () => {
      let id = await AsyncStorage.getItem(COUNTRY_STORAGE_KEY);
      if (!id) {
        // Installation existante (déjà connectée avant le multi-pays) :
        // on la garde sur les Comores sans rien demander.
        const legacy = await AsyncStorage.multiGet(LEGACY_SESSION_KEYS);
        if (legacy.some(([, v]) => !!v)) {
          id = DEFAULT_COUNTRY_ID;
          await AsyncStorage.setItem(COUNTRY_STORAGE_KEY, id);
        }
      }
      const cached = await AsyncStorage.getItem(CONFIG_CACHE_KEY);
      const cachedConfig: CountryConfig | null = cached ? JSON.parse(cached) : null;
      if (cachedConfig && cachedConfig.id === id) setCountry(cachedConfig);

      // Langue : choix explicite de l'usager, sinon langue par défaut du pays
      const savedLang = await getSavedLanguage();
      const initialLang = savedLang || (cachedConfig && cachedConfig.id === id ? cachedConfig.defaultLocale : null);
      if (initialLang) {
        await applyLanguage(initialLang, { persist: false });
        setLanguageState(i18n.language);
      }

      if (!id) {
        setNeedsSelection(true);
        setReady(true);
        return;
      }
      setReady(true);
      // Rafraîchit la configuration en arrière-plan
      const fresh = await fetchConfig(id);
      if (fresh) {
        setCountry(fresh);
        await AsyncStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(fresh));
      }
    })();
  }, []);

  const loadCountries = useCallback(async () => {
    const { data } = await api.get('/countries');
    setCountries(data);
    return data as CountrySummary[];
  }, []);

  const selectCountry = useCallback(async (id: string) => {
    const config = (await fetchConfig(id)) || (id === DEFAULT_COUNTRY_ID ? FALLBACK_COUNTRY : null);
    if (!config) throw new Error('country-unavailable');
    await AsyncStorage.multiSet([
      [COUNTRY_STORAGE_KEY, config.id],
      [CONFIG_CACHE_KEY, JSON.stringify(config)],
    ]);
    setCountry(config);
    setNeedsSelection(false);
    // Le design (Comores / Raha) est fixé au démarrage : on redémarre l'app si le pays choisi en change
    const themeChanged = themeIsMayaFor(config.id) !== isMayaTheme();

    // L'usager connecté : son pays est enregistré sur son compte
    try {
      const token = await AsyncStorage.getItem('@comoro_move_token');
      const session = await AsyncStorage.getItem('@raha_session');
      if (token && session && JSON.parse(session).user) {
        await api.patch('/users/me', { countryId: config.id });
      }
    } catch { /* best-effort */ }

    // Sans choix explicite de langue, la langue suit le pays
    const savedLang = await getSavedLanguage();
    if (!savedLang) {
      const needsReload = await applyLanguage(config.defaultLocale, { persist: false });
      setLanguageState(i18n.language);
      if (needsReload) reloadApp();
    }
    if (themeChanged) reloadApp();
  }, []);

  const setLanguage = useCallback(async (lang: string) => {
    const needsReload = await applyLanguage(lang);
    setLanguageState(i18n.language);
    if (needsReload) {
      Alert.alert(i18n.t('language.restartTitle'), i18n.t('language.restartBody'), [
        { text: 'OK', onPress: () => reloadApp() },
      ]);
    }
  }, []);

  const value = useMemo<CountryContextValue>(() => {
    const locale = resolveLanguage(language);
    const capitalCity = country.cities.find((c) => c.isCapital) || country.cities[0];
    return {
      ready,
      needsSelection,
      country,
      countries,
      loadCountries,
      selectCountry,
      language,
      setLanguage,
      formatMoney: (amountMinor, currency) => formatMoneyRaw(
        amountMinor,
        currency || country.currency,
        // Montant d'une autre devise que celle du pays : décimales standard de cette devise
        !currency || currency === country.currency ? country.currencyDecimals : currencyDecimals(currency),
        locale,
      ),
      toMinor: (input) => toMinorRaw(input, country.currencyDecimals),
      fromMinor: (amountMinor) => fromMinorRaw(amountMinor, country.currencyDecimals),
      formatDate: (value, options) => formatDateRaw(value, country.timezone, locale, options),
      formatTime: (value) => formatTimeRaw(value, country.timezone, locale),
      capital: capitalCity
        ? { name: capitalCity.name, lat: capitalCity.lat, lng: capitalCity.lng }
        : { name: country.name, lat: country.map.latitude, lng: country.map.longitude },
    };
  }, [ready, needsSelection, country, countries, loadCountries, selectCountry, language, setLanguage]);

  return <CountryContext.Provider value={value}>{children}</CountryContext.Provider>;
}

export function useCountry() {
  const ctx = useContext(CountryContext);
  if (!ctx) throw new Error('useCountry doit être utilisé dans un CountryProvider');
  return ctx;
}
