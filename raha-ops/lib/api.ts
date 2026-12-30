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

// Messages clairs quand le serveur ne répond pas ou que la session a expiré.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== 'undefined') {
      if (!err.response) {
        err.response = { data: { message: "Le serveur Raha ne répond pas. Vérifie ta connexion Internet ou que le serveur Railway est bien démarré, puis actualise la page." } };
      } else if (err.response.status === 401 && !window.location.pathname.startsWith('/login')) {
        localStorage.removeItem('raha_ops_token');
        localStorage.removeItem('raha_ops_admin');
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);
