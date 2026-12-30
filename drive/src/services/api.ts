import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Même serveur que l'app Raha.
export const API_URL = 'https://comoro-move-backend-production.up.railway.app/api';
export const TOKEN_KEY = '@raha_drive_token';
export const COUNTRY_KEY = '@raha_drive_country';

export const api = axios.create({ baseURL: API_URL, timeout: 20000 });

api.interceptors.request.use(async (config) => {
  const [token, country] = await Promise.all([AsyncStorage.getItem(TOKEN_KEY), AsyncStorage.getItem(COUNTRY_KEY)]);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (country) config.headers['X-Country'] = country;
  return config;
});

export function apiError(err: any, fallback = 'Une erreur est survenue. Réessayez.'): string {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED' || err?.message === 'Network Error') return 'Connexion impossible. Vérifiez votre réseau.';
  return fallback;
}
