'use client';
import { useAuth } from '../context/AuthContext';

// Admin global : choisit le pays affiché (Comores par défaut, ou tous les pays).
// Admin pays : voit son pays, sans choix.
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

  // Comores en premier, puis les autres pays par ordre alphabétique.
  const sorted = [...countries].sort((a, b) => {
    if (a.id === 'KM') return -1;
    if (b.id === 'KM') return 1;
    return a.name.localeCompare(b.name, 'fr');
  });

  return (
    <div className="mt-3">
      <label className="block text-[10px] uppercase tracking-wide text-sand/50 mb-1 font-medium">Pays affiché</label>
      <select
        value={countryFilter}
        onChange={(e) => setCountryFilter(e.target.value)}
        className="w-full rounded-lg bg-white/10 text-sand text-xs px-2 py-2 border border-white/10 focus:outline-none focus:ring-1 focus:ring-coral"
      >
        {sorted.length === 0 && <option value="KM" className="text-charcoal">🇰🇲 Comores (chargement des pays…)</option>}
        {sorted.map((c) => (
          <option key={c.id} value={c.id} className="text-charcoal">{c.flag ? `${c.flag} ` : ''}{c.name}</option>
        ))}
        <option value="" className="text-charcoal">🌍 Tous les pays</option>
      </select>
    </div>
  );
}
