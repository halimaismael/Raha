import axios from 'axios';
import { getCountryFilter } from './countries';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('raha_ops_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    // Admin global : filtre pays choisi dans la barre latérale (ignoré côté
    // serveur pour un admin pays, qui ne voit que son pays).
    const filter = getCountryFilter(); // Comores par défaut
    if (filter && !(config.params && 'country' in config.params)) {
      config.params = { ...(config.params || {}), country: filter };
    }
  }
  return config;
});
