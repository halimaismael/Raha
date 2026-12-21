'use client';
import { useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { formatMoney, formatDate } from '../../lib/countries';
import { toMinor } from '../../lib/rides';
import { useAuth } from '../../context/AuthContext';

// Codes promo des courses à la demande. Pourcentage (tous pays possible) ou
// montant fixe (lié à un pays et à sa devise). L'utilisation n'est comptée
// qu'une fois la course terminée.

interface Promo {
  id: string; code: string; description: string | null; countryId: string | null; discountType: 'PERCENT' | 'FIXED';
  value: number; currency: string | null; maxDiscount: number | null; minFare: number | null;
  startsAt: string | null; endsAt: string | null; maxUses: number | null; maxUsesPerUser: number; usedCount: number;
  firstRideOnly: boolean; active: boolean;
}

const input = 'w-full mt-1 px-3 py-2 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-coral';
const EMPTY = {
  code: '', description: '', countryId: '', discountType: 'PERCENT', value: '', maxDiscount: '', minFare: '',
  startsAt: '', endsAt: '', maxUses: '', maxUsesPerUser: '1', firstRideOnly: false,
};

export default function PromosPage() {
  const { isGlobal, admin, countries, countryOf } = useAuth();
  const [promos, setPromos] = useState<Promo[]>([]);
  const [form, setForm] = useState<any>({ ...EMPTY });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const { data } = await api.get('/promos');
      setPromos(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement');
    }
  }
  useEffect(() => { load(); }, []);

  const countryId = isGlobal ? form.countryId : admin?.countryId || '';
  const decimals = countryOf(countryId || undefined)?.currencyDecimals ?? 0;
  const currency = countryOf(countryId || undefined)?.currency;

  async function create() {
    setError(null);
    const isFixed = form.discountType === 'FIXED';
    const amount = (v: string) => (v ? toMinor(v, decimals) : null);
    const body: any = {
      code: form.code,
      description: form.description || null,
      countryId: countryId || null,
      discountType: form.discountType,
      value: isFixed ? amount(form.value) : Number(form.value),
      maxDiscount: countryId ? amount(form.maxDiscount) : null,
      minFare: countryId ? amount(form.minFare) : null,
      startsAt: form.startsAt || null,
      endsAt: form.endsAt || null,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      maxUsesPerUser: Number(form.maxUsesPerUser) || 1,
      firstRideOnly: form.firstRideOnly,
    };
    if (body.value == null || Number.isNaN(body.value)) { setError('Valeur de réduction invalide'); return; }
    setSaving(true);
    try {
      await api.post('/promos', body);
      setForm({ ...EMPTY });
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors de la création');
    } finally {
      setSaving(false);
    }
  }

  async function toggle(p: Promo) {
    await api.patch(`/promos/${p.id}`, { active: !p.active });
    await load();
  }

  function valueLabel(p: Promo) {
    const c = countryOf(p.countryId || undefined);
    const base = p.discountType === 'PERCENT' ? `-${p.value} %` : `-${formatMoney(p.value, p.currency || 'KMF', c?.currencyDecimals)}`;
    const cap = p.maxDiscount != null && p.currency !== null ? ` (max ${formatMoney(p.maxDiscount, c?.currency || 'KMF', c?.currencyDecimals)})` : '';
    return base + cap;
  }

  return (
    <DashboardShell title="Codes promo" subtitle="Réductions sur les courses à la demande">
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}

      <div className="bg-white rounded-2xl border border-line p-5 mb-6">
        <div className="font-semibold text-charcoal mb-3">Nouveau code</div>
        <div className="grid grid-cols-4 gap-3 text-xs font-semibold text-slate uppercase">
          <label>Code<input className={input} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="BIENVENUE" /></label>
          {isGlobal && (
            <label>Pays
              <select className={input} value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value })}>
                <option value="">Tous les pays (pourcentage uniquement)</option>
                {[...countries].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
              </select>
            </label>
          )}
          <label>Type
            <select className={input} value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
              <option value="PERCENT">Pourcentage</option>
              <option value="FIXED" disabled={!countryId}>Montant fixe</option>
            </select>
          </label>
          <label>{form.discountType === 'PERCENT' ? 'Réduction (%)' : `Montant (${currency || ''})`}
            <input className={input} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          </label>
          {countryId && <label>Réduction max ({currency})<input className={input} value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} /></label>}
          {countryId && <label>Course minimum ({currency})<input className={input} value={form.minFare} onChange={(e) => setForm({ ...form, minFare: e.target.value })} /></label>}
          <label>Début<input type="date" className={input} value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
          <label>Fin<input type="date" className={input} value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
          <label>Utilisations max (total)<input className={input} value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} placeholder="illimité" /></label>
          <label>Par usager<input className={input} value={form.maxUsesPerUser} onChange={(e) => setForm({ ...form, maxUsesPerUser: e.target.value })} /></label>
          <label className="col-span-2">Description (affichée à l'usager)<input className={input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="flex items-center gap-2 normal-case mt-5">
            <input type="checkbox" checked={form.firstRideOnly} onChange={(e) => setForm({ ...form, firstRideOnly: e.target.checked })} />
            Première course uniquement
          </label>
        </div>
        <button onClick={create} disabled={saving || !form.code || !form.value} className="mt-4 px-4 py-2 rounded-xl bg-ocean text-white text-sm font-semibold disabled:opacity-50">
          {saving ? 'Création…' : 'Créer le code'}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-line overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-sand text-slate text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Code</th>
              <th className="text-left px-4 py-3">Pays</th>
              <th className="text-left px-4 py-3">Réduction</th>
              <th className="text-left px-4 py-3">Validité</th>
              <th className="text-left px-4 py-3">Utilisations</th>
              <th className="text-left px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody>
            {promos.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate">Aucun code promo</td></tr>}
            {promos.map((p) => {
              const c = countryOf(p.countryId || undefined);
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-4 py-3">
                    <div className="font-semibold font-mono">{p.code}</div>
                    {p.description && <div className="text-xs text-slate">{p.description}</div>}
                    {p.firstRideOnly && <div className="text-xs text-lagoon">1re course</div>}
                  </td>
                  <td className="px-4 py-3">{p.countryId ? `${c?.flag || ''} ${c?.name || p.countryId}` : '🌍 Tous'}</td>
                  <td className="px-4 py-3">{valueLabel(p)}</td>
                  <td className="px-4 py-3 text-xs text-slate">
                    {p.startsAt ? formatDate(p.startsAt) : '—'} → {p.endsAt ? formatDate(p.endsAt) : '—'}
                  </td>
                  <td className="px-4 py-3">{p.usedCount}{p.maxUses != null ? ` / ${p.maxUses}` : ''}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggle(p)} title="Activer / désactiver">
                      <Badge label={p.active ? 'Actif' : 'Désactivé'} tone={p.active ? 'success' : 'neutral'} />
                    </button>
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
