import { api, API_URL } from './api';

// Courses à la demande (type Uber/Bolt) — appels à /api/rides.
// Montants : entiers en unité mineure de la devise (voir useCountry().formatMoney).

export type RideVehicleType = 'TAXI' | 'VOITURE' | 'CAMION';
export type RideStatus = 'SEARCHING' | 'DRIVER_ASSIGNED' | 'DRIVER_ARRIVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_DRIVER';
export const RIDE_ACTIVE_STATUSES: RideStatus[] = ['SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'];

export interface RidePoint { lat: number; lng: number; name?: string | null; note?: string | null }

export interface RideOption {
  vehicleType: RideVehicleType;
  currency: string;
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  bookingFee: number;
  surgeX100: number;
  subtotal: number;
  discount: number;
  total: number;
  cancellationFee: number;
  freeCancellationMinutes: number;
  driversNearby: number;
  pickupEtaMin: number | null;
  driverPositions: { lat: number; lng: number }[];
  quoteToken: string;
}

export interface RideEstimate {
  countryId: string;
  currency: string;
  currencyDecimals: number;
  cityName: string | null;
  distanceKm: number;
  durationMin: number;
  promo: { valid: boolean; code: string; message: string } | null;
  options: RideOption[];
}

export interface RideNeeds {
  elles?: boolean; // Raha Elles : chauffeuses du programme Elles
  accessibility?: boolean;
  wheelchair?: boolean;
  pet?: { type: string; size: 'small' | 'medium' | 'large' } | null;
  luggage?: number;
  note?: string;
}

// Chauffeur proposé au passager (liste « chauffeurs près de vous »)
export interface RideProposalDriver {
  key: string;
  name: string;
  photoUrl?: string | null;
  rating: number;
  ratingCount: number;
  vehicle: { type: RideVehicleType; brand: string; model: string; plateNumber: string; seatCapacity: number; color?: string | null };
  distanceKm: number;
  etaMin: number;
  total: number;
  subtotal: number;
  surgeX100: number;
  currency: string;
  quoteToken: string;
  position: { lat: number; lng: number; heading: number | null };
}

export interface RideProposals {
  countryId: string;
  currency: string;
  currencyDecimals: number;
  cityName: string | null;
  distanceKm: number;
  durationMin: number;
  routePath: { lat: number; lng: number }[] | null;
  options: {
    vehicleType: RideVehicleType; total: number; baseFare: number; distanceFare: number; timeFare: number;
    bookingFee: number; surgeX100: number; subtotal: number; quoteToken: string;
  }[];
  drivers: RideProposalDriver[];
}

export interface RideDriver {
  kind: 'INDEPENDENT' | 'AGENCY';
  id: string;
  name: string;
  photoUrl?: string | null;
  rating: number;
  ratingCount: number;
  professionalCode?: string | null;
  agencyName?: string | null;
  phone?: string | null;
}

export interface Ride {
  id: string;
  reference: string;
  countryId: string;
  vehicleType: RideVehicleType;
  status: RideStatus;
  pickup: RidePoint;
  dropoff: RidePoint;
  distanceKm: number;
  durationMin: number;
  actualDistanceKm?: number | null;
  currency: string;
  price: {
    baseFare: number; distanceFare: number; timeFare: number; bookingFee: number; surgeX100: number;
    subtotal: number; discount: number; total: number; final: number | null; cancellationFee: number | null; promoCode: string | null;
  };
  paymentMethod: 'CASH_ON_BOARD' | 'MOBILE_MONEY';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  passengers?: number;
  needs?: RideNeeds | null;
  scheduledAt?: string | null;
  vehicle: { id: string; type: string; brand: string; model: string; plateNumber: string; photoUrl?: string | null } | null;
  requestedAt: string;
  acceptedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  // Vue passager
  pickupPin?: string | null;
  shareToken?: string;
  driver?: RideDriver | null;
  // Vue chauffeur
  passenger?: { id: string; name: string; photoUrl?: string | null; rating: number; phone?: string | null } | null;
  earnings?: { gross: number; commission: number; net: number };
  myRating?: { rating: number; comment?: string | null; tags: string[] } | null;
}

export interface RideOffer {
  offerId: string;
  expiresAt: string;
  timeoutSec: number;
  ride: {
    id: string; reference: string; vehicleType: RideVehicleType; pickup: RidePoint; dropoff: RidePoint;
    distanceKm: number; durationMin: number; currency: string; total: number; surgeX100: number; paymentMethod: string;
    earningsNet: number; pickupDistanceKm: number; pickupEtaMin?: number; passengerRating: number | null;
  };
}

export interface DriverState {
  online: boolean;
  vehicleId: string | null;
  vehicles: { id: string; type: RideVehicleType; brand: string; model: string; plateNumber: string }[];
  currentRide: Ride | null;
  pendingOffer: RideOffer | null;
  emergencyNumber: string | null;
}

export interface RideReceipt {
  reference: string;
  status: RideStatus;
  dateLabel: string;
  from: string;
  to: string;
  distanceKm: number;
  durationMin: number;
  driver: { name: string; professionalCode?: string | null; agencyName?: string | null } | null;
  vehicle: { label: string; plateNumber: string } | null;
  currency: string;
  lines: { key: string; label: string; amount: number | null; formatted: string }[];
  total: number;
  totalFormatted: string;
  paymentMethod: string;
  paymentStatus: string;
  text: string;
}

// Lien public de partage du trajet (page web, sans app)
export function shareUrl(shareToken: string) {
  return `${API_URL.replace(/\/api\/?$/, '')}/share/${shareToken}`;
}

export const ridesApi = {
  options: () => api.get('/rides/options').then((r) => r.data as { enabled: boolean; emergencyNumber: string | null; vehicleTypes: RideVehicleType[] }),
  estimate: (body: { pickup: RidePoint; dropoff: RidePoint; promoCode?: string }) =>
    api.post('/rides/estimate', body).then((r) => r.data as RideEstimate),
  proposals: (body: { pickup: RidePoint; dropoff: RidePoint; passengers?: number; elles?: boolean }) =>
    api.post('/rides/proposals', body).then((r) => r.data as RideProposals),
  request: (body: {
    pickup: RidePoint; dropoff: RidePoint; vehicleType: RideVehicleType; quoteToken?: string; promoCode?: string; pickupNote?: string;
    driverKey?: string; passengers?: number; needs?: RideNeeds | null; scheduledAt?: string | null;
  }) => api.post('/rides', body).then((r) => r.data as Ride),
  active: () => api.get('/rides/active').then((r) => r.data as Ride | null),
  mine: () => api.get('/rides/mine').then((r) => r.data as Ride[]),
  get: (id: string) => api.get(`/rides/${id}`).then((r) => r.data as Ride),
  cancel: (id: string, reason?: string) => api.post(`/rides/${id}/cancel`, { reason }).then((r) => r.data as Ride),
  rate: (id: string, body: { rating: number; comment?: string; tags?: string[] }) => api.post(`/rides/${id}/rate`, body).then((r) => r.data as Ride),
  locations: (id: string) => api.get(`/rides/${id}/locations`).then((r) => r.data as { lat: number; lng: number }[]),
  receipt: (id: string) => api.get(`/rides/${id}/receipt`).then((r) => r.data as RideReceipt),
  sos: (body: { rideId?: string; bookingId?: string; lat?: number; lng?: number; message?: string }) =>
    api.post('/sos', body).then((r) => r.data as { id: string; emergencyNumber: string | null }),

  // Chauffeur
  driverState: () => api.get('/rides/driver/state').then((r) => r.data as DriverState),
  goOnline: (body: { vehicleId?: string; lat?: number; lng?: number }) => api.post('/rides/driver/online', body).then((r) => r.data),
  goOffline: () => api.post('/rides/driver/offline').then((r) => r.data),
  sendLocation: (body: { lat: number; lng: number; heading?: number | null; speedKmh?: number | null }) => api.post('/rides/driver/location', body),
  accept: (offerId: string) => api.post(`/rides/offers/${offerId}/accept`).then((r) => r.data as Ride),
  decline: (offerId: string) => api.post(`/rides/offers/${offerId}/decline`).then((r) => r.data),
  arrived: (id: string) => api.post(`/rides/${id}/arrived`).then((r) => r.data as Ride),
  start: (id: string, pin: string) => api.post(`/rides/${id}/start`, { pin }).then((r) => r.data as Ride),
  complete: (id: string) => api.post(`/rides/${id}/complete`, { cashCollected: true }).then((r) => r.data as Ride),
  driverCancel: (id: string) => api.post(`/rides/${id}/driver-cancel`).then((r) => r.data),
  earnings: (days: number) => api.get('/rides/driver/earnings', { params: { days } }).then((r) => r.data as {
    rides: number; gross: number; commission: number; net: number; commissionPercent: number; currency: string;
  }),
};

// Message d'erreur lisible renvoyé par l'API
export function apiError(err: any, fallback: string): string {
  return err?.response?.data?.message || fallback;
}
