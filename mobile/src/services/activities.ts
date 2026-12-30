import { api } from './api';

// Activité de l'usager (trajets, commandes, courses moto, colis) — /api/activities
export type ActivityKind = 'RIDE' | 'ORDER' | 'MOTO' | 'PARCEL';
export type ActivityStatus = 'PENDING' | 'ONGOING' | 'COMPLETED' | 'DELIVERED' | 'CANCELLED';

export interface ActivityRow {
  id: string;
  reference: string;
  kind: ActivityKind;
  title: string;
  subtitle?: string | null;
  priceMinor: number;
  currency: string;
  itemCount?: number | null;
  status: ActivityStatus;
  occurredAt: string;
  details?: any;
  isDemo: boolean;
}

export const activitiesApi = {
  mine: () => api.get('/activities/mine').then((r) => r.data as ActivityRow[]),
  // Crée les exemples en base si l'usager n'a encore aucune activité
  demo: () => api.post('/activities/demo').then((r) => r.data as ActivityRow[]),
  one: (id: string) => api.get(`/activities/${id}`).then((r) => r.data as ActivityRow),
};
