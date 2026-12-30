// Outils pays pour l'espace interne "Agence Raha".

export interface CountryLite {
  id: string;
  name: string;
  flag?: string;
  currency: string;
  currencyDecimals: number;
  timezone: string;
  active?: boolean;
}

// Filtre pays choisi par un admin global ('' = tous les pays).
export const COUNTRY_FILTER_KEY = 'raha_ops_country_filter';

export function getCountryFilter(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(COUNTRY_FILTER_KEY) || '';
}

// Décimales connues hors liste chargée (repli).
const DECIMALS: Record<string, number> = { KMF: 0, XOF: 0, XAF: 0, BIF: 0, GNF: 0, KRW: 0, EUR: 2, CHF: 2, USD: 2, LYD: 3 };
const LABELS: Record<string, string> = { XOF: 'F CFA', XAF: 'F CFA' };

export function formatMoney(amount: number, currency: string, decimals?: number) {
  const d = decimals ?? DECIMALS[currency] ?? 2;
  const n = ((amount || 0) / Math.pow(10, d)).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${n} ${LABELS[currency] || currency}`;
}

export function formatDate(value: string | Date, timezone?: string, opts?: Intl.DateTimeFormatOptions) {
  try {
    return new Date(value).toLocaleString('fr-FR', { ...(opts || { dateStyle: 'short' }), ...(timezone ? { timeZone: timezone } : {}) });
  } catch {
    return new Date(value).toLocaleDateString('fr-FR');
  }
}

// Montants par devise ({ KMF: 2500, EUR: 1200 }) : jamais additionnés entre devises.
export function formatMoneyMap(map: Record<string, number> | undefined | null) {
  const entries = Object.entries(map || {}).filter(([, v]) => v);
  if (!entries.length) return '—';
  return entries.map(([cur, amount]) => formatMoney(amount, cur)).join(' · ');
}
