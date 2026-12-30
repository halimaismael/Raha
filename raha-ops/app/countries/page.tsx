'use client';
import { useEffect, useMemo, useState } from 'react';
import DashboardShell from '../../components/DashboardShell';
import Badge from '../../components/Badge';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

interface Service { id: string; name: string; category: string }
interface City { id: string; name: string; lat: number; lng: number; averageSpeedKmh: number | null; isCapital: boolean; active?: boolean }
interface Doc { key: string; label: string; required?: boolean }
interface Country {
  id: string; name: string; flag?: string; currency: string; currencyDecimals: number; dialCode: string;
  timezone: string; defaultLocale: string; languages: string[]; active: boolean;
  averageSpeedKmh: number; paymentProviders: string[]; smsProvider: string; smsUnitCostUsdCents: number;
  driverDocuments: Doc[]; weatherUrl: string | null;
  cities: City[];
  services: { serviceId: string; active: boolean; service: Service }[];
  _count: { users: number; agencies: number; independentDrivers: number; bookings: number };
}
interface OpsAdmin { id: string; name: string; email: string; scope: 'GLOBAL' | 'COUNTRY'; countryId: string | null }

const input = 'w-full mt-1 px-3 py-2 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-coral';
const label = 'text-xs font-semibold text-slate uppercase';

export default function CountriesPage() {
  const { isGlobal } = useAuth();
  const [countries, setCountries] = useState<Country[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  async function load() {
    try {
      const { data } = await api.get('/countries/admin/all', { params: { country: undefined } });
      setCountries(data);
      setSelectedId((prev) => prev || data[0]?.id || '');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  // Catalogue complet des services : union de ceux rattachés aux pays.
  const allServices = useMemo(() => {
    const map = new Map<string, Service>();
    countries.forEach((c) => c.services.forEach((s) => map.set(s.service.id, s.service)));
    return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [countries]);

  const selected = countries.find((c) => c.id === selectedId);
  const visible = countries.filter((c) => !search || `${c.name} ${c.id}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <DashboardShell title="Pays & services" subtitle="Pays ouverts, services proposés, villes et réglages locaux">
      {loading && <p className="text-slate">Chargement...</p>}
      {!loading && error && <div className="bg-red-50 text-red-600 text-sm rounded-xl p-4 mb-6">{error}</div>}

      {!loading && !error && (
        <div className="grid grid-cols-[280px_1fr] gap-6">
          <div className="bg-white rounded-2xl border border-line p-3 h-fit">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un pays" className={`${input} mb-2`} />
            <div className="max-h-[70vh] overflow-y-auto">
              {visible.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full flex items-center justify-between text-left px-3 py-2 rounded-lg text-sm ${c.id === selectedId ? 'bg-ocean/10 text-ocean font-semibold' : 'hover:bg-sand'}`}
                >
                  <span>{c.flag} {c.name}</span>
                  {!c.active && <span className="text-[10px] text-slate">fermé</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            {selected && (
              <CountryPanel key={selected.id} country={selected} allServices={allServices} isGlobal={isGlobal} onChanged={load} />
            )}
            {isGlobal && <CountryAdmins countries={countries} />}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

function CountryPanel({ country, allServices, isGlobal, onChanged }: {
  country: Country; allServices: Service[]; isGlobal: boolean; onChanged: () => void;
}) {
  const [form, setForm] = useState({
    averageSpeedKmh: String(country.averageSpeedKmh),
    paymentProviders: country.paymentProviders.join(', '),
    smsProvider: country.smsProvider,
    smsUnitCostUsdCents: String(country.smsUnitCostUsdCents),
    weatherUrl: country.weatherUrl || '',
    driverDocuments: country.driverDocuments.map((d) => `${d.key} | ${d.label}`).join('\n'),
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [newCity, setNewCity] = useState({ name: '', lat: '', lng: '', averageSpeedKmh: '' });

  const serviceState = (id: string) => country.services.find((s) => s.serviceId === id)?.active || false;

  async function run(fn: () => Promise<any>, ok: string) {
    setSaving(true);
    setMessage(null);
    try {
      await fn();
      setMessage(ok);
      onChanged();
    } catch (err: any) {
      setMessage(err?.response?.data?.message || 'Erreur');
    } finally {
      setSaving(false);
    }
  }

  function save() {
    const docs = form.driverDocuments.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [key, ...rest] = l.split('|');
      const k = key.trim().toUpperCase().replace(/\s+/g, '_');
      return { key: k, label: (rest.join('|').trim() || key.trim()), required: true };
    });
    const body: any = {
      averageSpeedKmh: Number(form.averageSpeedKmh) || country.averageSpeedKmh,
      weatherUrl: form.weatherUrl || null,
      driverDocuments: docs,
    };
    if (isGlobal) {
      body.paymentProviders = form.paymentProviders.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
      body.smsProvider = form.smsProvider.trim().toUpperCase();
      body.smsUnitCostUsdCents = Number(form.smsUnitCostUsdCents) || 0;
    }
    run(() => api.patch(`/countries/${country.id}`, body), 'Réglages enregistrés.');
  }

  return (
    <div className="bg-white rounded-2xl border border-line p-6">
      <div className="flex items-start justify-between mb-5">
        <div>
          <h2 className="text-xl font-display font-bold text-charcoal">{country.flag} {country.name}</h2>
          <p className="text-xs text-slate mt-1">
            {country.id} · {country.currency} ({country.currencyDecimals} déc.) · {country.dialCode} · {country.timezone} · langues : {country.languages.join(', ')}
          </p>
          <p className="text-xs text-slate mt-1">
            {country._count.users} usagers · {country._count.agencies} agences · {country._count.independentDrivers} chauffeurs · {country._count.bookings} réservations
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge label={country.active ? 'Ouvert' : 'Fermé'} tone={country.active ? 'success' : 'neutral'} />
          {isGlobal && (
            <button
              disabled={saving}
              onClick={() => {
                if (!confirm(country.active ? `Fermer ${country.name} ? Il disparaîtra des choix de pays.` : `Ouvrir ${country.name} sur Raha ?`)) return;
                run(() => api.patch(`/countries/${country.id}`, { active: !country.active }), country.active ? 'Pays fermé.' : 'Pays ouvert.');
              }}
              className="text-xs font-semibold px-4 py-1.5 rounded-full border border-line hover:bg-sand disabled:opacity-50"
            >
              {country.active ? 'Fermer le pays' : 'Ouvrir le pays'}
            </button>
          )}
        </div>
      </div>

      {message && <div className="text-sm bg-sand rounded-lg px-3 py-2 mb-4">{message}</div>}

      <h3 className="font-semibold text-charcoal text-sm mb-2">Services proposés</h3>
      <div className="grid grid-cols-3 gap-2 mb-6">
        {allServices.map((s) => {
          const on = serviceState(s.id);
          return (
            <label key={s.id} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border ${on ? 'border-ocean bg-ocean/5' : 'border-line'}`}>
              <input
                type="checkbox" checked={on} disabled={saving}
                onChange={() => run(() => api.put(`/countries/${country.id}/services/${s.id}`, { active: !on }), `${s.name} ${on ? 'désactivé' : 'activé'}.`)}
              />
              <span>{s.name}</span>
              <span className="ml-auto text-[10px] text-slate">{s.category === 'SPECIALIZED' ? 'spécialisé' : 'générique'}</span>
            </label>
          );
        })}
      </div>

      <h3 className="font-semibold text-charcoal text-sm mb-2">Réglages</h3>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <span className={label}>Vitesse moyenne (km/h, calcul des ETA)</span>
          <input type="number" value={form.averageSpeedKmh} onChange={(e) => setForm({ ...form, averageSpeedKmh: e.target.value })} className={input} />
        </div>
        <div>
          <span className={label}>Lien météo (optionnel)</span>
          <input value={form.weatherUrl} onChange={(e) => setForm({ ...form, weatherUrl: e.target.value })} className={input} />
        </div>
        <div>
          <span className={label}>Moyens de paiement (codes, séparés par virgule)</span>
          <input disabled={!isGlobal} value={form.paymentProviders} onChange={(e) => setForm({ ...form, paymentProviders: e.target.value })} className={input} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className={label}>Fournisseur SMS</span>
            <input disabled={!isGlobal} value={form.smsProvider} onChange={(e) => setForm({ ...form, smsProvider: e.target.value })} className={input} />
          </div>
          <div>
            <span className={label}>Coût SMS (cents USD)</span>
            <input disabled={!isGlobal} type="number" value={form.smsUnitCostUsdCents} onChange={(e) => setForm({ ...form, smsUnitCostUsdCents: e.target.value })} className={input} />
          </div>
        </div>
      </div>
      <div className="mb-4">
        <span className={label}>Documents exigés des chauffeurs (un par ligne : CODE | Libellé)</span>
        <textarea rows={5} value={form.driverDocuments} onChange={(e) => setForm({ ...form, driverDocuments: e.target.value })} className={`${input} font-mono text-xs`} />
      </div>
      <button onClick={save} disabled={saving} className="bg-ocean text-white font-semibold px-5 py-2 rounded-full text-sm disabled:opacity-50">
        Enregistrer les réglages
      </button>

      <h3 className="font-semibold text-charcoal text-sm mt-8 mb-2">Villes / zones</h3>
      <table className="w-full text-sm mb-3">
        <thead>
          <tr className="text-left text-xs text-slate uppercase border-b border-line">
            <th className="py-2">Ville</th><th className="py-2">Coordonnées</th><th className="py-2">Vitesse (km/h)</th>
          </tr>
        </thead>
        <tbody>
          {country.cities.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0">
              <td className="py-2">{c.name} {c.isCapital && <span className="text-[10px] text-coral font-semibold">capitale</span>}</td>
              <td className="py-2 text-slate text-xs">{c.lat.toFixed(3)}, {c.lng.toFixed(3)}</td>
              <td className="py-2">
                <input
                  type="number" defaultValue={c.averageSpeedKmh ?? ''} placeholder={`${country.averageSpeedKmh} (pays)`}
                  onBlur={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null;
                    if (v === c.averageSpeedKmh) return;
                    run(() => api.patch(`/countries/cities/${c.id}`, { averageSpeedKmh: v }), `Vitesse de ${c.name} mise à jour.`);
                  }}
                  className="w-28 px-2 py-1 rounded border border-line text-sm"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-2 items-end">
        <input placeholder="Nouvelle ville" value={newCity.name} onChange={(e) => setNewCity({ ...newCity, name: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-line text-sm" />
        <input placeholder="Latitude" value={newCity.lat} onChange={(e) => setNewCity({ ...newCity, lat: e.target.value })} className="w-28 px-3 py-2 rounded-lg border border-line text-sm" />
        <input placeholder="Longitude" value={newCity.lng} onChange={(e) => setNewCity({ ...newCity, lng: e.target.value })} className="w-28 px-3 py-2 rounded-lg border border-line text-sm" />
        <input placeholder="km/h" value={newCity.averageSpeedKmh} onChange={(e) => setNewCity({ ...newCity, averageSpeedKmh: e.target.value })} className="w-20 px-3 py-2 rounded-lg border border-line text-sm" />
        <button
          disabled={saving || !newCity.name || !newCity.lat || !newCity.lng}
          onClick={() => run(async () => {
            await api.post(`/countries/${country.id}/cities`, { ...newCity, averageSpeedKmh: newCity.averageSpeedKmh || undefined });
            setNewCity({ name: '', lat: '', lng: '', averageSpeedKmh: '' });
          }, 'Ville ajoutée.')}
          className="bg-ocean text-white font-semibold px-4 py-2 rounded-full text-xs disabled:opacity-50"
        >
          Ajouter
        </button>
      </div>
    </div>
  );
}

function CountryAdmins({ countries }: { countries: Country[] }) {
  const [admins, setAdmins] = useState<OpsAdmin[]>([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', countryId: 'KM' });
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    try {
      const { data } = await api.get('/countries/admin/admins');
      setAdmins(data);
    } catch { /* admin pays : pas d'accès */ }
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await api.post('/countries/admin/admins', form);
      setForm({ name: '', email: '', password: '', countryId: form.countryId });
      setMessage('Admin pays créé.');
      load();
    } catch (err: any) {
      setMessage(err?.response?.data?.message || 'Erreur');
    }
  }

  async function remove(a: OpsAdmin) {
    if (!confirm(`Retirer l'accès de ${a.name} ?`)) return;
    await api.delete(`/countries/admin/admins/${a.id}`);
    load();
  }

  const nameOf = (id: string | null) => countries.find((c) => c.id === id);

  return (
    <div className="bg-white rounded-2xl border border-line p-6">
      <h2 className="font-display font-bold text-charcoal mb-1">Admins par pays</h2>
      <p className="text-xs text-slate mb-4">Un admin pays ne voit et ne gère que les agences, chauffeurs et usagers de son pays.</p>
      <table className="w-full text-sm mb-5">
        <tbody>
          {admins.map((a) => (
            <tr key={a.id} className="border-b border-line last:border-0">
              <td className="py-2 font-semibold">{a.name}</td>
              <td className="py-2 text-slate">{a.email}</td>
              <td className="py-2">{a.scope === 'GLOBAL' ? '🌍 Global' : `${nameOf(a.countryId)?.flag || ''} ${nameOf(a.countryId)?.name || a.countryId}`}</td>
              <td className="py-2 text-right">
                {a.scope === 'COUNTRY' && (
                  <button onClick={() => remove(a)} className="text-xs text-red-600 font-semibold hover:underline">Retirer</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {message && <div className="text-sm bg-sand rounded-lg px-3 py-2 mb-3">{message}</div>}
      <form onSubmit={create} className="grid grid-cols-5 gap-2 items-end">
        <input required placeholder="Nom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg border border-line text-sm" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-line text-sm" />
        <input required type="password" minLength={6} placeholder="Mot de passe" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 rounded-lg border border-line text-sm" />
        <select value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value })} className="px-3 py-2 rounded-lg border border-line text-sm">
          {countries.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
        </select>
        <button type="submit" className="bg-ocean text-white font-semibold px-4 py-2 rounded-full text-xs">Créer l&apos;admin</button>
      </form>
    </div>
  );
}
