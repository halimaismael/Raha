// Montants : toujours des ENTIERS en unité mineure de la devise
// (KMF : 1 = 1 franc ; EUR : 1 = 1 centime). Voir Country.currencyDecimals.

// Valide un montant reçu par l'API. Accepte un nombre ou une chaîne
// numérique ; refuse les décimales (l'app convertit avant d'envoyer).
function parseAmount(value, { allowNull = false } = {}) {
  if (value === null || value === undefined || value === '') {
    if (allowNull) return null;
    const err = new Error('Montant requis');
    err.statusCode = 400;
    throw err;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    const err = new Error("Montant invalide : un entier positif est attendu (unité mineure de la devise, ex : centimes)");
    err.statusCode = 400;
    throw err;
  }
  return n;
}

// Formatage lisible (notifications, SMS) : formatMoney(250000, 'EUR', 2, 'fr') -> "2 500,00 €"
function formatMoney(amountMinor, currency, decimals = 0, locale = 'fr') {
  const major = Number(amountMinor || 0) / 10 ** decimals;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    }).format(major);
  } catch {
    return `${major.toFixed(decimals)} ${currency}`;
  }
}

module.exports = { parseAmount, formatMoney };
