import { api } from './api';

// Raha Vélos / Raha Moto — appels à /api/outings.
export type OutingKind = 'BIKE' | 'MOTO';
export interface Zone { key: string; cityId: string; cityName: string; name: string; lat: number; lng: number; radiusKm: number; outings: number }
export interface RentalVehicle { id: string; name: string; kind: OutingKind; helmet: boolean; pricePerHourMinor: number; lat: number; lng: number; distanceKm: number }
export interface OutingMember { id: string; name: string; distanceKm: number; isMe: boolean; lat?: number; lng?: number; lastAt?: string }
export interface Outing {
  id: string; title: string; kind: OutingKind; mode: 'SOLO' | 'GROUP'; status: 'PLANNED' | 'ACTIVE' | 'DONE' | 'CANCELLED';
  isPublic: boolean; zoneKey: string; zoneName: string; zoneLat: number; zoneLng: number;
  startsAt: string; startedAt: string | null; finishedAt: string | null; hostName: string; isHost: boolean;
  inviteCode?: string; maxMembers: number; memberCount: number; isMember: boolean; isDemo: boolean;
  totalKm: number; members: OutingMember[];
}
export interface ChatMessage { id: string; authorName: string; text: string; createdAt: string; isMe: boolean; system: boolean }
export interface OutingStats { totalKm: number; outings: number; bikeKm: number; motoKm: number }

export const outingsApi = {
  zones: (kind: OutingKind) => api.get('/outings/zones', { params: { kind } }).then((r) => r.data as { currency: string; decimals: number; zones: Zone[] }),
  vehicles: (kind: OutingKind, zoneKey: string) => api.get('/outings/vehicles', { params: { kind, zoneKey } }).then((r) => r.data as { currency: string; vehicles: RentalVehicle[] }),
  open: (kind: OutingKind, zoneKey?: string) => api.get('/outings/open', { params: { kind, zoneKey } }).then((r) => r.data as Outing[]),
  mine: () => api.get('/outings/mine').then((r) => r.data as { stats: OutingStats; outings: Outing[] }),
  create: (body: any) => api.post('/outings', body).then((r) => r.data as Outing),
  get: (id: string) => api.get(`/outings/${encodeURIComponent(id)}`).then((r) => r.data as Outing),
  join: (id: string, body: any = {}) => api.post(`/outings/${encodeURIComponent(id)}/join`, body).then((r) => r.data as Outing),
  start: (id: string) => api.post(`/outings/${id}/start`).then((r) => r.data as Outing),
  location: (id: string, lat: number, lng: number) => api.post(`/outings/${id}/location`, { lat, lng }).then((r) => r.data as Outing),
  finish: (id: string) => api.post(`/outings/${id}/finish`).then((r) => r.data as Outing),
  cancel: (id: string) => api.post(`/outings/${id}/cancel`).then((r) => r.data),
  messages: (id: string, after?: string) => api.get(`/outings/${id}/messages`, { params: { after } }).then((r) => r.data as ChatMessage[]),
  send: (id: string, text: string) => api.post(`/outings/${id}/messages`, { text }).then((r) => r.data as ChatMessage),
};

export function errMsg(e: any): string {
  return e?.response?.data?.message || e?.message || 'Erreur';
}
