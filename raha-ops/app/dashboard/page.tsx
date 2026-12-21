'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import DashboardShell from '../../components/DashboardShell';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatMoney } from '../../lib/countries';
import { IconUser, IconBuilding, IconCar, IconRoute } from '../../components/Icons';

interface Stats {
  users: { total: number };
  agencies: { approved: number; pending: number };
  independentDrivers: { approved: number; pending: number };
  mwanaRequests: { pending: number; total: number };
  revenue?: { countryId: string; currency: string; amount: number; bookings: number }[];
}

function StatCard({ label, value, sub, tone, Icon, href }: {
  label: string; value: number; sub?: string; tone: string; Icon: any; href: string;
}) {
  return (
    <Link href={href} className="bg-white rounded-2xl border border-line p-6 shadow-card hover:shadow-soft transition-shadow block">
      <div className="flex items-center justify-between mb-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${tone}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      <div className="text-3xl font-display font-bold text-charcoal tabular-nums">{value}</div>
      <div className="text-sm text-slate mt-1">{label}</div>
      {sub && <div className="text-xs text-coral font-semibold mt-2">{sub}</div>}
    </Link>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { countryOf } = useAuth();

  useEffect(() => {
    api.get('/super-admin/stats')
      .then(({ data }) => setStats(data))
      .catch((err) => setError(err?.response?.data?.message || 'Erreur lors du chargement'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      title="Tableau de bord"
      subtitle="Vue d'ensemble de la plateforme Maya"
    >
      {loading && <p className="text-slate">Chargement...</p>}
      {!loading && error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4">{error}</div>}

      {!loading && stats && (
        <div className="grid grid-cols-4 gap-5">
          <StatCard
            label="Usagers inscrits"
            value={stats.users.total}
            tone="bg-ocean/10 text-ocean"
            Icon={IconUser}
            href="/users"
          />
          <StatCard
            label="Chauffeurs indépendants validés"
            value={stats.independentDrivers.approved}
            sub={stats.independentDrivers.pending > 0 ? `${stats.independentDrivers.pending} en attente de validation` : undefined}
            tone="bg-lagoon/15 text-lagoon"
            Icon={IconCar}
            href="/independent-drivers"
          />
          <StatCard
            label="Agences validées"
            value={stats.agencies.approved}
            sub={stats.agencies.pending > 0 ? `${stats.agencies.pending} en attente de validation` : undefined}
            tone="bg-ylang/20 text-[#8a6a04]"
            Icon={IconBuilding}
            href="/agencies"
          />
          <StatCard
            label="Rendez-vous Maya Mwana"
            value={stats.mwanaRequests.total}
            sub={stats.mwanaRequests.pending > 0 ? `${stats.mwanaRequests.pending} à traiter` : undefined}
            tone="bg-coral/10 text-coral"
            Icon={IconRoute}
            href="/appointments"
          />
        </div>
      )}

      {!loading && stats && (
        <div className="mt-8 bg-white rounded-2xl border border-line p-6">
          <h2 className="font-display font-bold text-charcoal mb-1">Réservations payées</h2>
          <p className="text-xs text-slate mb-4">Par pays et par devise : les montants de devises différentes ne sont jamais additionnés.</p>
          {(!stats.revenue || stats.revenue.length === 0) ? (
            <p className="text-sm text-slate">Aucun paiement enregistré pour le moment.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate uppercase tracking-wide border-b border-line">
                  <th className="py-2 font-semibold">Pays</th>
                  <th className="py-2 font-semibold">Réservations</th>
                  <th className="py-2 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {stats.revenue.map((r) => {
                  const c = countryOf(r.countryId);
                  return (
                    <tr key={`${r.countryId}-${r.currency}`} className="border-b border-line last:border-0">
                      <td className="py-2.5 text-charcoal">{c?.flag} {c?.name || r.countryId}</td>
                      <td className="py-2.5 text-slate tabular-nums">{r.bookings}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {formatMoney(r.amount, r.currency, c?.currency === r.currency ? c.currencyDecimals : undefined)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
