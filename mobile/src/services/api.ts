import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ⚠️ Remplacez par l'URL de votre backend déployé (ex: https://api.raha.km)
export const API_URL = 'https://comoro-move-backend-production.up.railway.app/api';

// Pays choisi par l'usager (code ISO, ex: "KM") — envoyé à chaque requête
// dans l'en-tête X-Country : le backend filtre véhicules, trajets, agences
// et services selon ce pays.
export const COUNTRY_STORAGE_KEY = '@raha_country';

export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

api.interceptors.request.use(async (config) => {
  const [token, country] = await Promise.all([
    AsyncStorage.getItem('@comoro_move_token'),
    AsyncStorage.getItem(COUNTRY_STORAGE_KEY),
  ]);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (country) {
    config.headers['X-Country'] = country;
  }
  return config;
});

export async function saveToken(token: string) {
  await AsyncStorage.setItem('@comoro_move_token', token);
}

export async function clearToken() {
  await AsyncStorage.removeItem('@comoro_move_token');
}
