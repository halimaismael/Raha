'use client';
import { useAuth } from '../context/AuthContext';

// Admin global : choisit le pays affiché (ou tous). Admin pays : voit son pays, sans choix.
export default function CountrySwitcher() {
  const { isGlobal, admin, countries, countryFilter, setCountryFilter, countryOf } = useAuth();

  if (!isGlobal) {
    const c = countryOf(admin?.countryId);
    return (
      <div className="mt-3 text-xs text-sand/80">
        Admin pays : <span className="font-semibold text-white">{c ? `${c.flag || ''} ${c.name}` : admin?.countryId}</span>
      </div>
    );
  }

  return (
    <select
      value={countryFilter}
      onChange={(e) => setCountryFilter(e.target.value)}
      className="mt-3 w-full rounded-lg bg-white/10 text-sand text-xs px-2 py-2 border border-white/10 focus:outline-none"
    >
      <option value="" className="text-charcoal">🌍 Tous les pays</option>
      {[...countries].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((c) => (
        <option key={c.id} value={c.id} className="text-charcoal">{c.flag ? `${c.flag} ` : ''}{c.name}</option>
      ))}
    </select>
  );
}
