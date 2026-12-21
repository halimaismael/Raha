import { CountryConfig } from '../types';

// Configuration des Comores embarquée dans l'app : utilisée tant que la
// configuration du pays n'a pas pu être chargée depuis le backend (premier
// lancement hors ligne, ou backend pas encore mis à jour). Reprend
// exactement les valeurs historiques de l'app (carte, météo, KMF).
export const DEFAULT_COUNTRY_ID = 'KM';

export const FALLBACK_COUNTRY: CountryConfig = {
  id: 'KM',
  iso3: 'COM',
  name: 'Comores',
  nameEn: 'Comoros',
  flag: '🇰🇲',
  currency: 'KMF',
  currencyDecimals: 0,
  dialCode: '+269',
  timezone: 'Indian/Comoro',
  defaultLocale: 'fr',
  languages: ['fr', 'ar'],
  active: true,
  map: { latitude: -11.62, longitude: 43.32, latitudeDelta: 0.55, longitudeDelta: 0.4 },
  averageSpeedKmh: 28,
  paymentProviders: [{ code: 'HOLLUPAY', label: 'HolluPay' }],
  driverDocuments: [],
  weatherUrl: 'https://meteocomores.km/',
  cities: [
    { id: 'moroni', name: 'Moroni', lat: -11.7042, lng: 43.2402, isCapital: true },
    { id: 'mitsamiouli', name: 'Mitsamiouli', lat: -11.3833, lng: 43.2833, isCapital: false },
    { id: 'foumbouni', name: 'Foumbouni', lat: -11.8833, lng: 43.6167, isCapital: false },
    { id: 'mbeni', name: 'Mbéni', lat: -11.5, lng: 43.3833, isCapital: false },
    { id: 'ouzioini', name: 'Ouzioini', lat: -11.6, lng: 43.4, isCapital: false },
    { id: 'mitsoudje', name: 'Mitsoudjé', lat: -11.8, lng: 43.28, isCapital: false },
    { id: 'dembeni', name: 'Dembéni', lat: -11.65, lng: 43.4, isCapital: false },
  ],
  // null = catalogue complet (comportement historique)
  services: null,
};
