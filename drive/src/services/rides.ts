import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, API_URL, TOKEN_KEY } from './api';

// Courses à la demande côté chauffeur (mêmes routes que l'app Raha).
export interface Point { lat: number; lng: number; name?: string | null; note?: string | null }
export interface Offer {
  offerId: string; expiresAt: string; timeoutSec: number;
  ride: {
    id: string; reference: string; pickup: Point; dropoff: Point; distanceKm: number; durationMin: number; currency: string;
    total: number; earningsNet: number; pickupDistanceKm: number; passengerRating: number | null; paymentMethod: string;
  };
}
export interface Ride {
  id: string; reference: string; status: 'DRIVER_ASSIGNED' | 'DRIVER_ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | string;
  pickup: Point; dropoff: Point; distanceKm: number; durationMin: number; currency: string;
  price: { total: number; final: number | null };
  passengers?: number; needs?: any; scheduledAt?: string | null;
  passenger?: { id: string; name: string; rating: number; phone?: string | null } | null;
  earnings?: { gross: number; commission: number; net: number };
  requestedAt: string; completedAt?: string | null;
}
export interface DriverState {
  online: boolean; vehicleId: string | null;
  vehicles: { id: string; type: string; brand: string; model: string; plateNumber: string }[];
  currentRide: Ride | null; pendingOffer: Offer | null; emergencyNumber: string | null;
}
export interface Earnings { days: number; rides: number; gross: number; commission: number; net: number; commissionPercent: number; currency: string; distanceKm: number }

export const ridesApi = {
  state: () => api.get('/rides/driver/state').then((r) => r.data as DriverState),
  online: (body: { vehicleId?: string; lat?: number; lng?: number }) => api.post('/rides/driver/online', body).then((r) => r.data),
  offline: () => api.post('/rides/driver/offline').then((r) => r.data),
  location: (body: { lat: number; lng: number; heading?: number | null; speedKmh?: number | null }) => api.post('/rides/driver/location', body),
  accept: (offerId: string) => api.post(`/rides/offers/${offerId}/accept`).then((r) => r.data as Ride),
  decline: (offerId: string) => api.post(`/rides/offers/${offerId}/decline`).then((r) => r.data),
  arrived: (id: string) => api.post(`/rides/${id}/arrived`).then((r) => r.data as Ride),
  start: (id: string, pin: string) => api.post(`/rides/${id}/start`, { pin }).then((r) => r.data as Ride),
  complete: (id: string) => api.post(`/rides/${id}/complete`, { cashCollected: true }).then((r) => r.data as Ride),
  cancel: (id: string) => api.post(`/rides/${id}/driver-cancel`).then((r) => r.data),
  history: () => api.get('/rides/driver/history').then((r) => r.data as Ride[]),
  earnings: (days: number) => api.get('/rides/driver/earnings', { params: { days } }).then((r) => r.data as Earnings),
};

export interface Me {
  driver: { id: string; firstName: string; lastName: string; photoUrl: string | null; professionalCode: string | null; phone: string; email: string | null; countryId: string };
  currency: string; currencyDecimals: number; ratingAvg: number; ratingCount: number;
  todayRides: number; todayGross: number; unreadNotifications: number;
}
export const getMe = () => api.get('/drive/me').then((r) => r.data as Me);

export function money(minor: number, currency: string, decimals: number) {
  const v = (minor || 0) / 10 ** decimals;
  let txt: string;
  try { txt = v.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }); } catch { txt = v.toFixed(decimals); }
  return `${txt} ${currency}`;
}

let socket: Socket | null = null;
let socketToken: string | null = null;
export async function getSocket(): Promise<Socket> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (socket && socketToken === token) { if (!socket.connected) socket.connect(); return socket; }
  if (socket) socket.disconnect();
  socketToken = token;
  socket = io(API_URL.replace(/\/api\/?$/, ''), { transports: ['websocket'], auth: { token } });
  return socket;
}
export function closeSocket() { if (socket) socket.disconnect(); socket = null; socketToken = null; }
