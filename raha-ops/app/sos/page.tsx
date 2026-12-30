'use client';
import { useEffect, useRef, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/countries';
import { mapsLink } from '../../lib/rides';
import { useAuth } from '../../context/AuthContext';

// Alertes SOS des passagers et chauffeurs. La page se rafraîchit toutes les
// 5 secondes et signale toute nouvelle alerte par un son et le titre de l'onglet.

const STATUS: Record<string, { label: string; tone: 'danger' | 'warning' | 'success' }> = {
  OPEN: { label: 'Nouvelle', tone: 'danger' },
  ACKNOWLEDGED: { label: 'Prise en charge', tone: 'warning' },
  RESOLVED: { label: 'Résolue', tone: 'success' },
};

export default function SosPage() {
  const { countryOf } = useAuth();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [showResolved, setShowResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  async function load() {
    try {
      const { data } = await api.get('/sos', { params: { status: showResolved ? undefined : 'OPEN,ACKNOWLEDGED' } });
      // Nouvelle alerte depuis le dernier chargement : signal sonore
      if (known.current) {
        const fresh = data.filter((a: any) => a.status === 'OPEN' && !known.current!.has(a.id));
        if (fresh.length) {
          try { new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=').play(); } catch { /* ignoré */ }
        }
      }
      known.current = new Set(data.map((a: any) => a.id));
      const open = data.filter((a: any) => a.status === 'OPEN').length;
      document.title = open ? `(${open}) SOS — Agence Raha` : 'Agence Raha';
      setAlerts(data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement');
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [showResolved]);

  async function update(id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') {
    const note = status === 'RESOLVED' ? prompt('Note de clôture (facultatif)') || undefined : undefined;
    await api.patch(`/sos/${id}`, { status, note });
    await load();
  }

  return (
    <DashboardShell
      title="Alertes SOS"
      subtitle="Bouton SOS des passagers et chauffeurs, avec leur position"
      action={
        <label className="text-sm text-slate flex items-center gap-2">
          <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
          Afficher les alertes résolues
        </label>
      }
    >
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}
      {alerts.length === 0 && !error && <div className="bg-white rounded-2xl border border-line p-10 text-center text-slate">Aucune alerte en cours</div>}
      <div className="space-y-4">
        {alerts.map((a) => {
          const country = countryOf(a.countryId);
          const ride = a.ride;
          const person = a.raisedBy === 'PASSENGER'
            ? (ride?.user ? `${ride.user.firstName} ${ride.user.lastName} · ${ride.user.phone}` : a.user ? `${a.user.firstName} ${a.user.lastName} · ${a.user.phone}` : 'Passager')
            : (ride?.independentDriver ? `${ride.independentDriver.firstName} ${ride.independentDriver.lastName} · ${ride.independentDriver.phone}` : ride?.driver ? `${ride.driver.name} · ${ride.driver.phone}` : 'Chauffeur');
          const link = mapsLink(a.lat, a.lng);
          return (
            <div key={a.id} className={`bg-white rounded-2xl border p-5 ${a.status === 'OPEN' ? 'border-red-400 shadow-soft' : 'border-line'}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge label={STATUS[a.status].label} tone={STATUS[a.status].tone} />
                    <span className="text-sm text-slate">{country?.flag} {formatDate(a.createdAt, country?.timezone, { dateStyle: 'short', timeStyle: 'medium' })}</span>
                  </div>
                  <div className="mt-2 font-semibold text-charcoal">
                    {a.raisedBy === 'PASSENGER' ? 'Passager' : 'Chauffeur'} : {person}
                  </div>
                  {a.message && <div className="text-sm text-charcoal mt-1">« {a.message} »</div>}
                  {ride && (
                    <div className="text-sm text-slate mt-2">
                      Course {ride.reference} ({ride.status}) · {ride.pickupName || 'départ'} → {ride.dropoffName || 'arrivée'}
                      {ride.vehicle && <> · {ride.vehicle.brand} {ride.vehicle.model} {ride.vehicle.plateNumber}</>}
                      {ride.user && a.raisedBy !== 'PASSENGER' && <> · Passager : {ride.user.firstName} {ride.user.lastName} {ride.user.phone}</>}
                      {(ride.independentDriver || ride.driver) && a.raisedBy === 'PASSENGER' && (
                        <> · Chauffeur : {ride.independentDriver ? `${ride.independentDriver.firstName} ${ride.independentDriver.lastName} ${ride.independentDriver.phone}` : `${ride.driver.name} ${ride.driver.phone}`}</>
                      )}
                    </div>
                  )}
                  {a.bookingId && !ride && <div className="text-sm text-slate mt-2">Réservation {a.bookingId}</div>}
                  {a.handledBy && <div className="text-xs text-slate mt-2">Pris en charge par {a.handledBy}{a.resolutionNote ? ` — ${a.resolutionNote}` : ''}</div>}
                </div>
                <div className="flex flex-col gap-2 items-end">
                  {link && <a href={link} target="_blank" rel="noreferrer" className="text-sm text-ocean font-semibold hover:underline">📍 Voir la position</a>}
                  {a.status === 'OPEN' && (
                    <button onClick={() => update(a.id, 'ACKNOWLEDGED')} className="px-4 py-2 rounded-xl bg-coral text-white text-sm font-semibold">Je prends en charge</button>
                  )}
                  {a.status !== 'RESOLVED' && (
                    <button onClick={() => update(a.id, 'RESOLVED')} className="px-4 py-2 rounded-xl border border-line text-sm">Marquer résolue</button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </DashboardShell>
  );
}
