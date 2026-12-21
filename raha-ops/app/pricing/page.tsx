'use client';
import { useEffect, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { VEHICLE_LABELS, toMajor, toMinor } from '../../lib/rides';

// Tarifs et réglages des courses à la demande, par pays (et par ville).
// Sans grille saisie, des valeurs par défaut sont appliquées (marquées
// « par défaut ») : elles sont indicatives et doivent être validées.

interface Fare {
  id: string | null; cityId: string | null; vehicleType: string; currency: string;
  baseFare: number; perKm: number; perMinute: number; minimumFare: number; bookingFee: number;
  cancellationFee: number; freeCancellationMinutes: number; roundingUnit: number;
  surgeEnabled: boolean; maxSurgeX100: number; manualSurgeX100: number | null; isDefault?: boolean;
  city?: { name: string } | null;
}
interface Settings {
  enabled: boolean; offerTimeoutSec: number; searchRadiusKm: number; maxSearchRadiusKm: number; maxOffers: number;
  searchTimeoutSec: number; commissionPercent: number; emergencyNumber: string | null; isDefault?: boolean;
}
interface FareData {
  country: { id: string; name: string; currency: string; currencyDecimals: number };
  cities: { id: string; name: string }[];
  countryRules: Fare[];
  cityRules: Fare[];
  settings: Settings;
}

const AMOUNTS: { key: keyof Fare; label: string }[] = [
  { key: 'baseFare', label: 'Prise en charge' },
  { key: 'perKm', label: 'Prix / km' },
  { key: 'perMinute', label: 'Prix / minute' },
  { key: 'minimumFare', label: 'Minimum' },
  { key: 'bookingFee', label: 'Frais de service' },
  { key: 'cancellationFee', label: "Frais d'annulation" },
  { key: 'roundingUnit', label: 'Arrondi' },
];

const input = 'w-full px-2 py-1.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-coral';

function FareEditor({ fare, decimals, onSave, onDelete, title }: {
  fare: Fare; decimals: number; title: string;
  onSave: (body: any) => Promise<void>; onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [surgeEnabled, setSurgeEnabled] = useState(fare.surgeEnabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const f: Record<string, string> = {};
    AMOUNTS.forEach(({ key }) => { f[key] = toMajor(fare[key] as number, decimals); });
    f.freeCancellationMinutes = String(fare.freeCancellationMinutes);
    f.maxSurge = String(fare.maxSurgeX100 / 100);
    f.manualSurge = fare.manualSurgeX100 ? String(fare.manualSurgeX100 / 100) : '';
    setForm(f);
    setSurgeEnabled(fare.surgeEnabled);
  }, [fare, decimals]);

  async function save() {
    const body: any = { vehicleType: fare.vehicleType, cityId: fare.cityId, surgeEnabled };
    for (const { key, label } of AMOUNTS) {
      const v = toMinor(form[key], decimals);
      if (v == null) { setMessage(`${label} : montant invalide`); return; }
      body[key] = v;
    }
    body.freeCancellationMinutes = Number(form.freeCancellationMinutes) || 0;
    body.maxSurgeX100 = Math.round((Number(form.maxSurge) || 2) * 100);
    body.manualSurgeX100 = form.manualSurge ? Math.round(Number(form.manualSurge) * 100) : null;
    setSaving(true);
    setMessage(null);
    try {
      await onSave(body);
      setMessage('Enregistré');
    } catch (err: any) {
      setMessage(err?.response?.data?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-line p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold text-charcoal">{title}</div>
        {fare.isDefault ? <Badge label="Par défaut (à valider)" tone="warning" /> : <Badge label="Personnalisé" tone="success" />}
      </div>
      <div className="grid grid-cols-4 gap-3">
        {AMOUNTS.map(({ key, label }) => (
          <label key={key} className="text-xs text-slate">
            {label} ({fare.currency})
            <input className={input} value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </label>
        ))}
        <label className="text-xs text-slate">
          Annulation gratuite (min)
          <input className={input} value={form.freeCancellationMinutes ?? ''} onChange={(e) => setForm({ ...form, freeCancellationMinutes: e.target.value })} />
        </label>
        <label className="text-xs text-slate">
          Majoration max (x)
          <input className={input} value={form.maxSurge ?? ''} onChange={(e) => setForm({ ...form, maxSurge: e.target.value })} />
        </label>
        <label className="text-xs text-slate">
          Majoration forcée (x, vide = auto)
          <input className={input} value={form.manualSurge ?? ''} onChange={(e) => setForm({ ...form, manualSurge: e.target.value })} />
        </label>
        <label className="text-xs text-slate flex items-center gap-2 mt-5">
          <input type="checkbox" checked={surgeEnabled} onChange={(e) => setSurgeEnabled(e.target.checked)} />
          Majoration automatique
        </label>
      </div>
      <div className="flex items-center gap-3 mt-4">
        <button onClick={save} disabled={saving} className="px-4 py-2 rounded-xl bg-ocean text-white text-sm font-semibold disabled:opacity-50">
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        {onDelete && (
          <button onClick={onDelete} className="px-4 py-2 rounded-xl border border-line text-sm text-red-600">Supprimer</button>
        )}
        {message && <span className="text-sm text-slate">{message}</span>}
      </div>
    </div>
  );
}

export default function PricingPage() {
  const { isGlobal, admin, countries, countryFilter } = useAuth();
  const [countryId, setCountryId] = useState<string>('');
  const [data, setData] = useState<FareData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [newCity, setNewCity] = useState({ cityId: '', vehicleType: 'TAXI' });

  useEffect(() => {
    setCountryId(isGlobal ? (countryFilter || 'KM') : (admin?.countryId || 'KM'));
  }, [isGlobal, countryFilter, admin?.countryId]);

  async function load(id = countryId) {
    if (!id) return;
    try {
      const { data } = await api.get(`/fares/${id}`, { params: { country: undefined } });
      setData(data);
      setSettings({ ...data.settings });
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement');
    }
  }
  useEffect(() => { load(); }, [countryId]);

  async function saveFare(body: any) {
    await api.put(`/fares/${countryId}`, body, { params: { country: undefined } });
    await load();
  }

  async function deleteFare(id: string) {
    if (!confirm('Supprimer cette grille ? Les valeurs du pays (ou par défaut) seront utilisées.')) return;
    await api.delete(`/fares/rule/${id}`);
    await load();
  }

  async function saveSettings() {
    setSettingsMsg(null);
    try {
      await api.put(`/fares/${countryId}/settings`, {
        enabled: !!settings.enabled,
        offerTimeoutSec: Number(settings.offerTimeoutSec),
        searchRadiusKm: Number(settings.searchRadiusKm),
        maxSearchRadiusKm: Number(settings.maxSearchRadiusKm),
        maxOffers: Number(settings.maxOffers),
        searchTimeoutSec: Number(settings.searchTimeoutSec),
        commissionPercent: Number(settings.commissionPercent),
        emergencyNumber: settings.emergencyNumber || null,
      }, { params: { country: undefined } });
      setSettingsMsg('Réglages enregistrés');
      await load();
    } catch (err: any) {
      setSettingsMsg(err?.response?.data?.message || "Erreur lors de l'enregistrement");
    }
  }

  const decimals = data?.country.currencyDecimals ?? 0;
  const cityTemplate = (cityId: string, vehicleType: string): Fare => {
    const base = data!.countryRules.find((r) => r.vehicleType === vehicleType)!;
    return { ...base, id: null, cityId, isDefault: true };
  };

  return (
    <DashboardShell
      title="Tarifs des courses"
      subtitle="Prix estimé avant la course : prise en charge + distance + durée, majoration en forte demande"
      action={isGlobal ? (
        <select value={countryId} onChange={(e) => setCountryId(e.target.value)} className="px-3 py-2 rounded-xl border border-line text-sm">
          {[...countries].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((c) => (
            <option key={c.id} value={c.id}>{c.flag} {c.name}</option>
          ))}
        </select>
      ) : undefined}
    >
      {error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}
      {data && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-line p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-charcoal">Réglages de l'attribution automatique — {data.country.name}</div>
              {data.settings.isDefault && <Badge label="Valeurs par défaut" tone="warning" />}
            </div>
            <div className="grid grid-cols-4 gap-3 text-xs text-slate">
              <label className="flex items-center gap-2 mt-5">
                <input type="checkbox" checked={!!settings.enabled} onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />
                Courses à la demande ouvertes
              </label>
              <label>Délai pour accepter (s)<input className={input} value={settings.offerTimeoutSec ?? ''} onChange={(e) => setSettings({ ...settings, offerTimeoutSec: e.target.value })} /></label>
              <label>Rayon de recherche (km)<input className={input} value={settings.searchRadiusKm ?? ''} onChange={(e) => setSettings({ ...settings, searchRadiusKm: e.target.value })} /></label>
              <label>Rayon maximum (km)<input className={input} value={settings.maxSearchRadiusKm ?? ''} onChange={(e) => setSettings({ ...settings, maxSearchRadiusKm: e.target.value })} /></label>
              <label>Chauffeurs sollicités max<input className={input} value={settings.maxOffers ?? ''} onChange={(e) => setSettings({ ...settings, maxOffers: e.target.value })} /></label>
              <label>Durée max de recherche (s)<input className={input} value={settings.searchTimeoutSec ?? ''} onChange={(e) => setSettings({ ...settings, searchTimeoutSec: e.target.value })} /></label>
              <label>Commission Maya (%)<input className={input} value={settings.commissionPercent ?? ''} onChange={(e) => setSettings({ ...settings, commissionPercent: e.target.value })} /></label>
              <label>Numéro d'urgence (SOS)<input className={input} value={settings.emergencyNumber ?? ''} placeholder="ex : 112" onChange={(e) => setSettings({ ...settings, emergencyNumber: e.target.value })} /></label>
            </div>
            <div className="flex items-center gap-3 mt-4">
              <button onClick={saveSettings} className="px-4 py-2 rounded-xl bg-ocean text-white text-sm font-semibold">Enregistrer les réglages</button>
              {settingsMsg && <span className="text-sm text-slate">{settingsMsg}</span>}
            </div>
          </div>

          <h2 className="text-lg font-display font-bold text-charcoal">Grille du pays</h2>
          {data.countryRules.map((fare) => (
            <FareEditor key={`${fare.vehicleType}-${fare.id}`} fare={fare} decimals={decimals}
              title={`${VEHICLE_LABELS[fare.vehicleType] || fare.vehicleType} — tout le pays`}
              onSave={saveFare} onDelete={fare.id ? () => deleteFare(fare.id!) : undefined} />
          ))}

          <h2 className="text-lg font-display font-bold text-charcoal">Grilles par ville (prioritaires)</h2>
          {data.cityRules.map((fare) => (
            <FareEditor key={fare.id!} fare={fare} decimals={decimals}
              title={`${VEHICLE_LABELS[fare.vehicleType] || fare.vehicleType} — ${fare.city?.name || 'ville'}`}
              onSave={saveFare} onDelete={() => deleteFare(fare.id!)} />
          ))}
          <div className="bg-white rounded-2xl border border-dashed border-line p-5 flex items-end gap-3 text-xs text-slate">
            <label className="flex-1">Ville
              <select className={input} value={newCity.cityId} onChange={(e) => setNewCity({ ...newCity, cityId: e.target.value })}>
                <option value="">Choisir…</option>
                {data.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="flex-1">Véhicule
              <select className={input} value={newCity.vehicleType} onChange={(e) => setNewCity({ ...newCity, vehicleType: e.target.value })}>
                {Object.entries(VEHICLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <button
              disabled={!newCity.cityId}
              onClick={async () => {
                const tpl = cityTemplate(newCity.cityId, newCity.vehicleType);
                const body: any = { vehicleType: tpl.vehicleType, cityId: tpl.cityId };
                AMOUNTS.forEach(({ key }) => { body[key] = tpl[key]; });
                await saveFare(body);
                setNewCity({ cityId: '', vehicleType: 'TAXI' });
              }}
              className="px-4 py-2 rounded-xl bg-coral text-white text-sm font-semibold disabled:opacity-50">
              Ajouter une grille de ville
            </button>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
