'use client';
import { useCallback, useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge, { BadgeTone } from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMoneyMap } from '../../lib/countries';

interface DriverRow {
  id: string; professionalCode: string | null; firstName: string; lastName: string; phone: string; email: string | null;
  countryId: string; photoUrl: string | null; status: 'PENDING' | 'APPROVED' | 'SUSPENDED' | string;
  zones: string[]; licenseNumber: string | null; ratingAvg: number; ratingCount: number; createdAt: string; isDemo: boolean;
  online: boolean; onRide: boolean; onlineSince: string | null;
  vehicles: { id: string; type: string; brand: string; model: string; plateNumber: string; year: number | null; status: string }[];
  application: { id: string; reference: string; status: string; program: string; submittedAt: string | null } | null;
  stats: { rides: number; completed: number; cancelled: number; earnings: Record<string, number>; distanceKm: number; lastRideAt: string | null };
}

const TABS = [
  { key: 'ALL', label: 'Tous' },
  { key: 'APPROVED', label: 'Validés' },
  { key: 'ONLINE', label: 'En ligne' },
  { key: 'PENDING', label: 'En attente' },
  { key: 'SUSPENDED', label: 'Suspendus' },
];
const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  APPROVED: { label: 'Validé', tone: 'success' },
  PENDING: { label: 'En attente', tone: 'warning' },
  SUSPENDED: { label: 'Suspendu', tone: 'danger' },
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-slate font-semibold">{label}</div>
      <div className="text-sm text-charcoal mt-0.5 break-words">{value || '—'}</div>
    </div>
  );
}

export default function DriversPage() {
  const { countryOf, countryFilter } = useAuth();
  const [tab, setTab] = useState('ALL');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [demo, setDemo] = useState(false);
  const [rows, setRows] = useState<DriverRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true); setError(null);
    api.get('/drive/admin/drivers', { params: { status: tab, q: query, demo: demo ? '1' : '0' } })
      .then(({ data }) => setRows(data))
      .catch((err) => setError(err?.response?.data?.message || 'Erreur lors du chargement'))
      .finally(() => setLoading(false));
  }, [tab, query, demo]);
  useEffect(() => { load(); }, [load]);

  const online = rows.filter((r) => r.online).length;
  const approved = rows.filter((r) => r.status === 'APPROVED').length;
  const totalCompleted = rows.reduce((a, r) => a + r.stats.completed, 0);

  return (
    <DashboardShell title="Chauffeurs" subtitle="Tous les chauffeurs Raha Drive : statut, véhicule, courses et gains">
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          ['Chauffeurs affichés', rows.length],
          ['Validés', approved],
          ['En ligne maintenant', online],
          ['Courses terminées', totalCompleted],
        ].map(([label, value]) => (
          <div key={label as string} className="bg-white rounded-2xl border border-line px-5 py-4 shadow-card">
            <div className="text-xs text-slate">{label}</div>
            <div className="text-2xl font-display font-bold text-charcoal tabular-nums mt-1">{value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${tab === t.key ? 'bg-ocean text-white border-ocean' : 'bg-white text-charcoal border-line hover:bg-sandDeep'}`}>
            {t.label}
          </button>
        ))}
        <label className="flex items-center gap-2 text-xs text-slate ml-3 cursor-pointer">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="accent-[#6C3CE9]" />
          Inclure les chauffeurs d'exemple
        </label>
        <form className="ml-auto flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone, e-mail, RAHA-CH…"
            className="w-72 px-4 py-2 rounded-full border border-line bg-white text-sm focus:outline-none focus:ring-2 focus:ring-coral" />
          <button className="px-4 py-2 rounded-full border border-line bg-white text-sm font-medium hover:bg-sandDeep">Rechercher</button>
        </form>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-4">{error}</div>}
      {loading ? <p className="text-slate">Chargement...</p> : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-line"><EmptyState message="Aucun chauffeur dans cette liste." /></div>
      ) : (
        <div className="bg-white rounded-2xl border border-line shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate uppercase tracking-wide bg-sandDeep/50">
                <th className="px-5 py-3 font-semibold">Chauffeur</th>
                <th className="px-5 py-3 font-semibold">Pays</th>
                <th className="px-5 py-3 font-semibold">Statut</th>
                <th className="px-5 py-3 font-semibold">Véhicule</th>
                <th className="px-5 py-3 font-semibold">Note</th>
                <th className="px-5 py-3 font-semibold text-right">Courses</th>
                <th className="px-5 py-3 font-semibold text-right">Gains</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const c = countryOf(d.countryId);
                const st = STATUS[d.status] || { label: d.status, tone: 'neutral' as BadgeTone };
                const v = d.vehicles[0];
                const isOpen = open === d.id;
                return (
                  <FragmentRow key={d.id}>
                    <tr onClick={() => setOpen(isOpen ? null : d.id)} className="border-t border-line hover:bg-sand/60 cursor-pointer">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="relative w-9 h-9 rounded-full bg-ocean/10 text-ocean flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {(d.firstName[0] || '') + (d.lastName[0] || '')}
                            <span title={d.online ? (d.onRide ? 'En course' : 'En ligne') : 'Hors ligne'}
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${d.online ? (d.onRide ? 'bg-ylang' : 'bg-lagoon') : 'bg-line'}`} />
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-charcoal truncate">{d.firstName} {d.lastName} {d.isDemo && <span className="text-[10px] text-slate">(exemple)</span>}</div>
                            <div className="text-xs text-slate">{d.professionalCode || 'Code à l’activation'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate">{c?.flag} {c?.name || d.countryId}</td>
                      <td className="px-5 py-3.5"><Badge label={st.label} tone={st.tone} /></td>
                      <td className="px-5 py-3.5 text-slate">{v ? `${v.brand} ${v.model}` : '—'}</td>
                      <td className="px-5 py-3.5 text-slate tabular-nums">{d.ratingCount ? `★ ${d.ratingAvg.toFixed(1)} (${d.ratingCount})` : '—'}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-charcoal">{d.stats.completed}<span className="text-slate"> / {d.stats.rides}</span></td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-charcoal">{formatMoneyMap(d.stats.earnings)}</td>
                    </tr>
                    {isOpen && (
                      <tr className="border-t border-line bg-sand/50">
                        <td colSpan={7} className="px-5 py-5">
                          <div className="grid grid-cols-4 gap-5">
                            <Field label="Téléphone" value={d.phone} />
                            <Field label="E-mail" value={d.email} />
                            <Field label="Permis" value={d.licenseNumber} />
                            <Field label="Inscrit le" value={formatDate(d.createdAt, c?.timezone)} />
                            <Field label="Zones" value={d.zones.join(', ')} />
                            <Field label="Distance parcourue" value={`${d.stats.distanceKm} km`} />
                            <Field label="Courses annulées" value={d.stats.cancelled} />
                            <Field label="Dernière course" value={d.stats.lastRideAt ? formatDate(d.stats.lastRideAt, c?.timezone, { dateStyle: 'short', timeStyle: 'short' }) : null} />
                            <Field label="Dossier Raha Drive" value={d.application ? `${d.application.reference} · ${d.application.program === 'ELLES' ? 'Raha Elles' : 'Raha Drive'}` : null} />
                            <Field label="Véhicules" value={d.vehicles.length ? d.vehicles.map((x) => `${x.brand} ${x.model} (${x.plateNumber})`).join(' · ') : null} />
                            <Field label="En ligne depuis" value={d.online && d.onlineSince ? formatDate(d.onlineSince, c?.timezone, { timeStyle: 'short' }) : d.online ? 'Maintenant' : 'Hors ligne'} />
                          </div>
                          <p className="text-xs text-slate mt-4">Pour valider un dossier ou voir les documents, ouvre « Candidatures Raha Drive ».</p>
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate mt-3">Pays affiché : {countryFilter ? (countryOf(countryFilter)?.name || countryFilter) : 'tous les pays'} — change-le dans le menu de gauche.</p>
    </DashboardShell>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
