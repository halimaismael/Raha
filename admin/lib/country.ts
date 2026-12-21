// Pays de l'agence connectée : devise, fuseau horaire, indicatif, documents...
// Les montants sont stockés en entiers dans la plus petite unité de la devise
// (KMF : 0 décimale, EUR : 2, LYD : 3).

export interface CountryInfo {
  id: string;
  name: string;
  flag?: string;
  currency: string;
  currencyDecimals: number;
  dialCode: string;
  timezone: string;
  defaultLocale?: string;
  cities?: { id: string; name: string; isCapital?: boolean }[];
  driverDocuments?: { key: string; label: string; required?: boolean }[];
}

// Repli si la configuration n'est pas encore chargée (comportement historique).
export const DEFAULT_COUNTRY: CountryInfo = {
  id: 'KM', name: 'Comores', flag: '🇰🇲', currency: 'KMF', currencyDecimals: 0,
  dialCode: '+269', timezone: 'Indian/Comoro', defaultLocale: 'fr',
};

const CURRENCY_LABELS: Record<string, string> = { KMF: 'KMF', XOF: 'F CFA', XAF: 'F CFA' };

export function currencyLabel(c: CountryInfo = DEFAULT_COUNTRY) {
  return CURRENCY_LABELS[c.currency] || c.currency;
}

export function fromMinor(amount: number, c: CountryInfo = DEFAULT_COUNTRY) {
  return (amount || 0) / Math.pow(10, c.currencyDecimals || 0);
}

export function toMinor(value: string | number, c: CountryInfo = DEFAULT_COUNTRY) {
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * Math.pow(10, c.currencyDecimals || 0));
}

export function formatMoney(amount: number, c: CountryInfo = DEFAULT_COUNTRY, currency?: string) {
  const decimals = c.currencyDecimals || 0;
  const n = fromMinor(amount, c).toLocaleString('fr-FR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  });
  const label = currency && currency !== c.currency ? currency : currencyLabel(c);
  return `${n} ${label}`;
}

export function formatDateTime(value: string | Date, c: CountryInfo = DEFAULT_COUNTRY, opts?: Intl.DateTimeFormatOptions) {
  try {
    return new Date(value).toLocaleString('fr-FR', { timeZone: c.timezone, ...(opts || { dateStyle: 'short', timeStyle: 'short' }) });
  } catch {
    return new Date(value).toLocaleString('fr-FR', opts);
  }
}

export function phonePlaceholder(c: CountryInfo = DEFAULT_COUNTRY) {
  return `${c.dialCode} …`;
}

// Convertit une saisie "datetime-local" (heure locale du pays de l'agence,
// quel que soit le fuseau du navigateur) en ISO UTC pour le backend.
export function zonedLocalToISO(local: string, c: CountryInfo = DEFAULT_COUNTRY) {
  if (!local) return local;
  const asUtc = new Date(`${local}:00Z`);
  if (Number.isNaN(asUtc.getTime())) return local;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: c.timezone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(asUtc);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const zoned = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    const offset = zoned - asUtc.getTime();
    return new Date(asUtc.getTime() - offset).toISOString();
  } catch {
    return new Date(local).toISOString();
  }
}
