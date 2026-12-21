'use client';
import { useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { formatMoney, formatDate } from '../../lib/countries';
import { RIDE_STATUS_LABELS, RIDE_STATUS_TONES, VEHICLE_LABELS } from '../../lib/rides';
import { useAuth } from '../../context/AuthContext';

// Suivi des courses à la demande (type Uber/Bolt) : chiffres des dernières
// 24 h, chauffeurs en ligne et liste des courses, rafraîchie toutes les 10 s.

interface Stats {
  last24h: Record<string, number>;
  revenue24h: { currency: string; amount: number; rides: number }[];
  driversOnline: number;
  driversBusy: number;
  openSos: number;
}

const FILTERS = [
  { key: 'ACTIVE', label: 'En cours', statuses: 'SEARCHING,DRIVER_ASSIGNED,DRIVER_ARRIVED,IN_PROGRESS' },
  { key: 'DONE', label: 'Terminées', statuses: 'COMPLETED' },
  { key: 'FAILED', label: 'Annulées / sans chauffeur', statuses: 'CANCELLED,NO_DRIVER' },
  { key: 'ALL', label: 'Toutes', statuses: '' },
];

export default function RidesPage() {
  const { countryOf } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [rides, setRides] = useState<any[]>([]);
  const [filter, setFilter] = useState('ACTIVE');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const statuses = FILTERS.find((f) => f.key === filter)?.statuses;
    try {
      const [s, r] = await Promise.all([
        api.get('/rides/admin/stats'),
        api.get('/rides/admin/list', { params: statuses ? { status: statuses } : {} }),
      ]);
      setStats(s.data);
      setRides(r.data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement');
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [filter]);

  const cards = stats ? [
    { label: 'Chauffeurs en ligne', value: stats.driversOnline, hint: `${stats.driversBusy} en course` },
    { label: 'Courses (24 h)', value: Object.values(stats.last24h).reduce((a, b) => a + b, 0), hint: `${stats.last24h.COMPLETED || 0} terminées` },
    { label: 'Sans chauffeur (24 h)', value: stats.last24h.NO_DRIVER || 0, hint: 'demande non servie' },
    { label: 'Alertes SOS ouvertes', value: stats.openSos, hint: 'voir la page SOS', danger: stats.openSos > 0 },
  ] : [];

  return (
    <DashboardShell title="Courses à la demande" subtitle="Attribution automatique au chauffeur le plus proche, suivi en direct">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}

      <div className="grid grid-cols-4 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className={`bg-white rounded-2xl border p-5 ${c.danger ? 'border-red-300' : 'border-line'}`}>
            <div className="text-xs font-semibold text-slate uppercase">{c.label}</div>
            <div className={`text-3xl font-display font-bold mt-1 ${c.danger ? 'text-red-600' : 'text-charcoal'}`}>{c.value}</div>
            <div className="text-xs text-slate mt-1">{c.hint}</div>
          </div>
        ))}
      </div>
      {stats && stats.revenue24h.length > 0 && (
        <div className="bg-white rounded-2xl border border-line p-5 mb-6 text-sm">
          <span className="font-semibold text-charcoal">Chiffre d'affaires 24 h : </span>
          {stats.revenue24h.map((r) => `${formatMoney(r.amount, r.currency)} (${r.rides} courses)`).join(' · ')}
        </div>
      )}

      <div className="flex gap-2 mb-4">
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium ${filter === f.key ? 'bg-ocean text-white' : 'bg-white border border-line text-slate'}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-line overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-sand text-slate text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Course</th>
              <th className="text-left px-4 py-3">Trajet</th>
              <th className="text-left px-4 py-3">Passager</th>
              <th className="text-left px-4 py-3">Chauffeur</th>
              <th className="text-right px-4 py-3">Prix</th>
              <th className="text-left px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rides.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate">Aucune course</td></tr>
            )}
            {rides.map((r) => {
              const country = countryOf(r.countryId);
              return (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-charcoal">{r.reference}</div>
                    <div className="text-xs text-slate">{country?.flag} {formatDate(r.requestedAt, country?.timezone, { dateStyle: 'short', timeStyle: 'short' })}</div>
                    <div className="text-xs text-slate">{VEHICLE_LABELS[r.vehicleType] || r.vehicleType} · {r.offersCount} chauffeur(s) sollicité(s)</div>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <div className="truncate">🟢 {r.pickup.name || `${r.pickup.lat.toFixed(4)}, ${r.pickup.lng.toFixed(4)}`}</div>
                    <div className="truncate">🔴 {r.dropoff.name || `${r.dropoff.lat.toFixed(4)}, ${r.dropoff.lng.toFixed(4)}`}</div>
                    <div className="text-xs text-slate">{r.distanceKm} km · {r.durationMin} min</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{r.passenger?.name}</div>
                    <div className="text-xs text-slate">{r.passenger?.phone}</div>
                  </td>
                  <td className="px-4 py-3">
                    {r.driver ? (
                      <>
                        <div>{r.driver.name} <span className="text-xs text-[#8a6a04]">★ {r.driver.rating}</span></div>
                        <div className="text-xs text-slate">{r.driver.phone}{r.driver.agencyName ? ` · ${r.driver.agencyName}` : ''}</div>
                        {r.vehicle && <div className="text-xs text-slate">{r.vehicle.brand} {r.vehicle.model} · {r.vehicle.plateNumber}</div>}
                      </>
                    ) : <span className="text-slate">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="font-semibold">{formatMoney(r.price.final ?? r.price.total, r.currency, country?.currencyDecimals)}</div>
                    {r.price.surgeX100 > 100 && <div className="text-xs text-coral">x{(r.price.surgeX100 / 100).toFixed(1)}</div>}
                    {r.price.promoCode && <div className="text-xs text-lagoon">{r.price.promoCode}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge label={RIDE_STATUS_LABELS[r.status] || r.status} tone={RIDE_STATUS_TONES[r.status]} />
                    {r.cancelReason && <div className="text-xs text-slate mt-1">{r.cancelReason}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </DashboardShell>
  );
}
