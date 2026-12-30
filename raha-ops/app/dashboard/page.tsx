'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import DashboardShell from '../../components/DashboardShell';
import { api } from '../../lib/api';
import { IconUser, IconCar, IconRoute } from '../../components/Icons';

interface DriveStats {
  applications: { total: number; draft: number; toReview: number; approved: number; rejected: number };
  drivers: { total: number; approved: number; online: number; demo: number };
  clients: { users: number };
  rides: { total: number; completed: number };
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
      {sub && <div className="text-xs text-ocean font-semibold mt-2">{sub}</div>}
    </Link>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DriveStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get('/drive/admin/stats')
      .then(({ data }) => setStats(data))
      .catch((err) => setError(err?.response?.data?.message || 'Erreur lors du chargement'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell title="Tableau de bord" subtitle="Vue d'ensemble de Raha aux Comores">
      {loading && <p className="text-slate">Chargement...</p>}
      {!loading && error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4">{error}</div>}

      {!loading && stats && (
        <div className="grid grid-cols-4 gap-5">
          <StatCard
            label="Clients Raha inscrits"
            value={stats.clients.users}
            tone="bg-ocean/10 text-ocean"
            Icon={IconUser}
            href="/users"
          />
          <StatCard
            label="Candidatures Raha Drive"
            value={stats.applications.total}
            sub={stats.applications.toReview > 0 ? `${stats.applications.toReview} à vérifier` : undefined}
            tone="bg-lagoon/15 text-lagoon"
            Icon={IconCar}
            href="/drive-applications"
          />
          <StatCard
            label="Chauffeurs validés"
            value={stats.drivers.approved}
            sub={`${stats.drivers.online} en ligne`}
            tone="bg-ylang/20 text-[#8a6a04]"
            Icon={IconCar}
            href="/drive-applications"
          />
          <StatCard
            label="Courses"
            value={stats.rides.total}
            sub={`${stats.rides.completed} terminées`}
            tone="bg-coral/20 text-ocean"
            Icon={IconRoute}
            href="/rides"
          />
        </div>
      )}
    </DashboardShell>
  );
}
