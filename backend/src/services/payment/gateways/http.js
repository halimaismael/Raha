// Petit utilitaire HTTP commun aux passerelles de paiement (fetch natif Node 18+).
async function requestJson(url, { method = 'GET', headers = {}, body, form, timeoutMs = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const init = { method, headers: { Accept: 'application/json', ...headers }, signal: controller.signal };
    if (form) {
      init.body = new URLSearchParams(form);
      init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, init);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

// Montant en unité mineure (ex : centimes) -> montant en unité principale,
// avec le nombre de décimales accepté par la passerelle (arrondi au-dessus
// pour ne jamais encaisser moins que le prix affiché).
function toMajor(minorAmount, currencyDecimals, allowedDecimals) {
  const major = minorAmount / Math.pow(10, currencyDecimals || 0);
  const f = Math.pow(10, allowedDecimals);
  const rounded = Math.ceil(Math.round(major * f * 1000) / 1000) / f;
  return allowedDecimals ? rounded.toFixed(allowedDecimals) : String(rounded);
}

class GatewayError extends Error {
  constructor(message, details) {
    super(message);
    this.statusCode = 502;
    this.details = details;
  }
}

module.exports = { requestJson, toMajor, GatewayError };
