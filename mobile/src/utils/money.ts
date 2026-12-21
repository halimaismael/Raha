// Montants : le backend renvoie des ENTIERS en unité mineure de la devise
// (KMF : 1 = 1 franc, EUR : 1 = 1 centime). `decimals` = nombre de
// décimales de la devise (Country.currencyDecimals).

export function fromMinor(amountMinor: number, decimals = 0): number {
  return Number(amountMinor || 0) / 10 ** decimals;
}

// Saisie utilisateur ("2 500", "12,50") -> entier en unité mineure, ou null si invalide
export function toMinor(input: string | number, decimals = 0): number | null {
  const normalized = String(input).replace(/\s/g, '').replace(',', '.');
  if (!normalized) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 10 ** decimals);
}

// Devises sans centimes connues (si Intl ne sait pas répondre)
const ZERO_DECIMAL = ['KMF', 'XOF', 'XAF', 'BIF', 'GNF', 'VUV', 'JPY', 'RWF', 'DJF', 'UGX'];

// Nombre de décimales d'une devise (KMF = 0, EUR = 2, LYD = 3)
export function currencyDecimals(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return ZERO_DECIMAL.includes(currency) ? 0 : 2;
  }
}

// "2 500 KMF", "25,00 €"... Intl peut manquer de certaines devises selon le
// moteur JS : on retombe alors sur "montant + code devise".
export function formatMoney(amountMinor: number, currency = 'KMF', decimals = 0, locale = 'fr'): string {
  const major = fromMinor(amountMinor, decimals);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major).replace(/\u00a0/g, ' ');
  } catch {
    const fixed = major.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return `${fixed} ${currency}`;
  }
}
