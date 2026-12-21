// Outils partagés par les pages « courses à la demande » de Raha Ops.

export const RIDE_STATUS_LABELS: Record<string, string> = {
  SEARCHING: 'Recherche chauffeur',
  DRIVER_ASSIGNED: 'Chauffeur en route',
  DRIVER_ARRIVED: 'Chauffeur arrivé',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
  NO_DRIVER: 'Sans chauffeur',
};

export const RIDE_STATUS_TONES: Record<string, 'neutral' | 'success' | 'warning' | 'danger' | 'info'> = {
  SEARCHING: 'warning',
  DRIVER_ASSIGNED: 'info',
  DRIVER_ARRIVED: 'info',
  IN_PROGRESS: 'info',
  COMPLETED: 'success',
  CANCELLED: 'neutral',
  NO_DRIVER: 'danger',
};

export const VEHICLE_LABELS: Record<string, string> = { TAXI: 'Taxi', VOITURE: 'Confort', CAMION: 'Camion' };

// Montants : la base stocke des entiers en unité mineure (centimes...).
export function toMajor(minor: number | null | undefined, decimals: number): string {
  if (minor == null) return '';
  return String(minor / Math.pow(10, decimals));
}

export function toMinor(major: string, decimals: number): number | null {
  const n = Number(String(major).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * Math.pow(10, decimals));
}

export function mapsLink(lat?: number | null, lng?: number | null) {
  return lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : null;
}
