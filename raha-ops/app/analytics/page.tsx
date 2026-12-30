'use client';
import { useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import EmptyState from '../../components/EmptyState';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatMoneyMap } from '../../lib/countries';

interface CountryRow {
  country: { id: string; name: string; flag?: string; currency: string };
  rides: number; completed: number; cancelled: number; noDriver: number; active: number; completionRate: number;
  revenue: Record<string, number>; distanceKm: number; avgWaitSec: number | null; activePassengers: number; activeDrivers: number;
  clients: number; newClients: number; drivers: number; pendingDrivers: number; newDrivers: number; onlineDrivers: number;
  applications: { toReview: number; approved: number; rejected: number; draft: number };
}
interface Analytics {
  period: { days: number };
  scope: string;
  totals: {
    rides: number; completed: number; cancelled: number; noDriver: number; completionRate: number; revenue: Record<string, number>;
    distanceKm: number; avgWaitSec: number | null; activePassengers: number; activeDrivers: number;
    previousRides: number; growthRides: number | null;
  };
  daily: { date: string; rides: number; completed: number; cancelled: number }[];
  byCountry: CountryRow[];
  vehicleTypes: { name: string; count: number }[];
  cities: { name: string; count: number }[];
  hours: number[];
  topDrivers: { id: string; completed: number; revenue: Record<string, number>; driver: { firstName: string; lastName: string; countryId: string; professionalCode: string | null; ratingAvg: number } | null }[];
}

const VIOLET = '#6C3CE9';
const VIOLET_SOFT = '#D9CCFA';
const VEHICLE: Record<string, string> = { TAXI: 'Taxi', VOITURE: 'Voiture', CAMION: 'Camion', BUS: 'Bus' };
const fmtDur = (s: number | null) => (s == null ? '—' : s < 90 ? `${s} s` : `${Math.round(s / 60)} min`);
const nf = (n: number) => n.toLocaleString('fr-FR');

function Kpi({ label, value, sub, subTone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; subTone?: 'up' | 'down' | 'muted' }) {
  const tone = subTone === 'up' ? 'text-lagoon' : subTone === 'down' ? 'text-red-600' : 'text-slate';
  return (
    <div className="bg-white rounded-2xl border border-line px-5 py-4 shadow-card">
      <div className="text-xs text-slate">{label}</div>
      <div className="text-2xl font-display font-bold text-charcoal tabular-nums mt-1 break-words">{value}</div>
      {sub && <div className={`text-xs mt-1.5 font-medium ${tone}`}>{sub}</div>}
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-line shadow-card p-6">
      <h2 className="font-display font-bold text-charcoal">{title}</h2>
      {note && <p className="text-xs text-slate mt-0.5">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Barres empilées par jour : courses terminées (violet) + autres (violet clair).
function DailyChart({ data }: { data: Analytics['daily'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900, H = 220, padL = 34, padB = 26, padT = 10;
  const max = Math.max(4, ...data.map((d) => d.rides));
  const niceMax = Math.ceil(max / 4) * 4;
  const plotW = W - padL, plotH = H - padB - padT;
  const slot = plotW / data.length;
  const bw = Math.max(3, Math.min(22, slot * 0.7));
  const y = (v: number) => padT + plotH - (v / niceMax) * plotH;
  const step = Math.ceil(data.length / 8);
  const h = hover != null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Courses par jour">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const v = Math.round(niceMax * f);
          return (
            <g key={f}>
              <line x1={padL} x2={W} y1={y(v)} y2={y(v)} stroke="#E4DDF7" strokeWidth="1" />
              <text x={padL - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6B6585">{v}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const x = padL + slot * i + (slot - bw) / 2;
          const other = d.rides - d.completed;
          const yc = y(d.completed), yt = y(d.rides);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padL + slot * i} y={padT} width={slot} height={plotH} fill="transparent" />
              {d.completed > 0 && <rect x={x} y={yc} width={bw} height={y(0) - yc} rx={2} fill={VIOLET} opacity={hover == null || hover === i ? 1 : 0.55} />}
              {other > 0 && <rect x={x} y={yt} width={bw} height={Math.max(0, yc - yt - (d.completed > 0 ? 2 : 0))} rx={2} fill={VIOLET_SOFT} opacity={hover == null || hover === i ? 1 : 0.55} />}
              {i % step === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6B6585">{d.date.slice(8)}/{d.date.slice(5, 7)}</text>}
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="absolute top-0 right-0 bg-onyx text-white text-xs rounded-lg px-3 py-2 shadow-soft pointer-events-none">
          <div className="font-semibold">{h.date.split('-').reverse().join('/')}</div>
          <div>{h.rides} course{h.rides > 1 ? 's' : ''} · {h.completed} terminée{h.completed > 1 ? 's' : ''}</div>
          {h.cancelled > 0 && <div className="text-white/70">{h.cancelled} annulée{h.cancelled > 1 ? 's' : ''} / sans chauffeur</div>}
        </div>
      )}
      <div className="flex gap-5 text-xs text-slate mt-2">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: VIOLET }} />Terminées</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: VIOLET_SOFT }} />Autres (annulées, sans chauffeur, en cours)</span>
      </div>
    </div>
  );
}

function HBars({ items, format }: { items: { name: string; count: number }[]; format?: (n: string) => string }) {
  if (!items.length) return <p className="text-sm text-slate">Aucune donnée sur la période.</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.name} title={`${i.name} : ${i.count}`}>
          <div className="flex justify-between text-sm"><span className="text-charcoal">{format ? format(i.name) : i.name}</span><span className="text-slate tabular-nums">{nf(i.count)}</span></div>
          <div className="h-2 rounded-full bg-sandDeep mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(i.count / max) * 100}%`, background: VIOLET }} /></div>
        </li>
      ))}
    </ul>
  );
}

function HourChart({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(Math.max(...hours));
  return (
    <div>
      <div className="flex items-end gap-1 h-28">
        {hours.map((n, h) => (
          <div key={h} title={`${h} h : ${n} course${n > 1 ? 's' : ''}`} className="flex-1 rounded-t" style={{ height: `${Math.max(3, (n / max) * 100)}%`, background: h === peak && n > 0 ? VIOLET : VIOLET_SOFT }} />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-slate mt-1.5"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      {hours[peak] > 0 && <p className="text-xs text-slate mt-2">Heure la plus chargée : <span className="font-semibold text-charcoal">{peak} h</span> (heure locale du pays)</p>}
    </div>
  );
}

export default function AnalyticsPage() {
  const { countryFilter, countryOf } = useAuth();
  const [days, setDays] = useState(30);
  const [demo, setDemo] = useState(false);
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true); setError(null);
    api.get('/drive/admin/analytics', { params: { days, demo: demo ? '1' : '0' } })
      .then(({ data }) => setData(data))
      .catch((err) => setError(err?.response?.data?.message || 'Erreur lors du chargement'))
      .finally(() => setLoading(false));
  }, [days, demo]);

  const t = data?.totals;
  const scopeName = countryFilter ? (countryOf(countryFilter)?.name || countryFilter) : 'Tous les pays';
  const maxRides = Math.max(1, ...(data?.byCountry || []).map((c) => c.rides));
  const growth = t?.growthRides;

  return (
    <DashboardShell title="Analyses" subtitle={`${scopeName} · ${days} derniers jours`}>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {[7, 30, 90].map((d) => (
          <button key={d} onClick={() => setDays(d)}
            className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${days === d ? 'bg-ocean text-white border-ocean' : 'bg-white text-charcoal border-line hover:bg-sandDeep'}`}>
            {d} jours
          </button>
        ))}
        <label className="flex items-center gap-2 text-xs text-slate ml-3 cursor-pointer">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="accent-[#6C3CE9]" />
          Inclure les courses simulées (chauffeurs d'exemple)
        </label>
        <span className="ml-auto text-xs text-slate">Pour comparer ou isoler un pays, utilise « Pays affiché » dans le menu de gauche.</span>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-4">{error}</div>}
      {loading && <p className="text-slate">Chargement...</p>}

      {!loading && data && t && (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-4">
            <Kpi label="Courses demandées" value={nf(t.rides)}
              sub={growth == null ? 'Pas de période précédente' : `${growth >= 0 ? '▲' : '▼'} ${Math.abs(growth)} % vs période précédente (${nf(t.previousRides)})`}
              subTone={growth == null ? 'muted' : growth >= 0 ? 'up' : 'down'} />
            <Kpi label="Courses terminées" value={nf(t.completed)} sub={`${t.completionRate} % de réussite`} />
            <Kpi label="Chiffre d'affaires" value={formatMoneyMap(t.revenue)} sub="Courses terminées, par devise" subTone="muted" />
            <Kpi label="Distance parcourue" value={`${nf(t.distanceKm)} km`} sub={`Attente moyenne : ${fmtDur(t.avgWaitSec)}`} subTone="muted" />
            <Kpi label="Annulées" value={nf(t.cancelled)} />
            <Kpi label="Sans chauffeur" value={nf(t.noDriver)} sub="Aucun chauffeur trouvé" subTone="muted" />
            <Kpi label="Clients actifs" value={nf(t.activePassengers)} sub="Ont commandé sur la période" subTone="muted" />
            <Kpi label="Chauffeurs actifs" value={nf(t.activeDrivers)} sub="Ont reçu une course" subTone="muted" />
          </div>

          <Card title="Courses par jour" note="Courses demandées, terminées ou non">
            {t.rides === 0 ? <EmptyState message="Aucune course sur cette période." /> : <DailyChart data={data.daily} />}
          </Card>

          <Card title="Comparaison par pays" note="Les montants sont par devise et ne sont jamais additionnés entre pays.">
            {data.byCountry.length === 0 ? <EmptyState message="Aucun pays." /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate uppercase tracking-wide border-b border-line">
                      <th className="py-2 pr-4 font-semibold">Pays</th>
                      <th className="py-2 pr-4 font-semibold w-48">Courses</th>
                      <th className="py-2 pr-4 font-semibold text-right">Terminées</th>
                      <th className="py-2 pr-4 font-semibold text-right">Réussite</th>
                      <th className="py-2 pr-4 font-semibold text-right">Chiffre d'affaires</th>
                      <th className="py-2 pr-4 font-semibold text-right">Clients</th>
                      <th className="py-2 pr-4 font-semibold text-right">Chauffeurs</th>
                      <th className="py-2 pr-4 font-semibold text-right">À vérifier</th>
                      <th className="py-2 font-semibold text-right">Attente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCountry.map((c) => (
                      <tr key={c.country.id} className="border-b border-line last:border-0">
                        <td className="py-3 pr-4 font-semibold text-charcoal whitespace-nowrap">{c.country.flag} {c.country.name}</td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-sandDeep overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(c.rides / maxRides) * 100}%`, background: VIOLET }} /></div>
                            <span className="tabular-nums text-charcoal w-10 text-right">{nf(c.rides)}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">{nf(c.completed)}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{c.rides ? `${c.completionRate} %` : '—'}</td>
                        <td className="py-3 pr-4 text-right tabular-nums font-semibold whitespace-nowrap">{formatMoneyMap(c.revenue)}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{nf(c.clients)}{c.newClients > 0 && <span className="text-lagoon text-xs"> +{c.newClients}</span>}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{nf(c.drivers)}<span className="text-slate text-xs"> ({c.onlineDrivers} en ligne)</span>{c.newDrivers > 0 && <span className="text-lagoon text-xs"> +{c.newDrivers}</span>}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{c.applications.toReview || '—'}</td>
                        <td className="py-3 text-right tabular-nums text-slate">{fmtDur(c.avgWaitSec)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-slate mt-3">« + » : nouveaux clients et nouveaux chauffeurs inscrits pendant la période.</p>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-3 gap-6">
            <Card title="Types de véhicule"><HBars items={data.vehicleTypes} format={(n) => VEHICLE[n] || n} /></Card>
            <Card title="Villes les plus actives"><HBars items={data.cities} /></Card>
            <Card title="Courses par heure"><HourChart hours={data.hours} /></Card>
          </div>

          <Card title="Meilleurs chauffeurs" note="Classés par courses terminées sur la période">
            {data.topDrivers.length === 0 ? <p className="text-sm text-slate">Aucune course terminée sur la période.</p> : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate uppercase tracking-wide border-b border-line">
                    <th className="py-2 font-semibold">#</th><th className="py-2 font-semibold">Chauffeur</th><th className="py-2 font-semibold">Pays</th>
                    <th className="py-2 font-semibold text-right">Courses</th><th className="py-2 font-semibold text-right">Gains</th><th className="py-2 font-semibold text-right">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topDrivers.map((d, i) => (
                    <tr key={d.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 text-slate tabular-nums">{i + 1}</td>
                      <td className="py-2.5 font-semibold text-charcoal">{d.driver ? `${d.driver.firstName} ${d.driver.lastName}` : '—'} <span className="text-xs text-slate font-normal">{d.driver?.professionalCode}</span></td>
                      <td className="py-2.5 text-slate">{countryOf(d.driver?.countryId)?.flag} {countryOf(d.driver?.countryId)?.name || d.driver?.countryId}</td>
                      <td className="py-2.5 text-right tabular-nums">{d.completed}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold">{formatMoneyMap(d.revenue)}</td>
                      <td className="py-2.5 text-right tabular-nums text-slate">{d.driver ? `★ ${d.driver.ratingAvg.toFixed(1)}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
