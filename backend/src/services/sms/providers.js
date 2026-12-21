// ============================================================
// Fournisseurs SMS — un fournisseur par pays (Country.smsProvider), avec
// le coût unitaire estimé (Country.smsUnitCostUsdCents) enregistré dans
// la table sms_logs pour suivre les dépenses par pays.
//
//   LOG          : n'envoie rien, journalise seulement (développement)
//   GENERIC_HTTP : agrégateur HTTP local (variables SMS_API_URL / SMS_API_KEY)
//                  — c'est le fournisseur historique des Comores
//   TWILIO       : Twilio (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM)
//   AFRICASTALKING : Africa's Talking (AT_USERNAME / AT_API_KEY / AT_SENDER_ID
//                  facultatif / AT_ENV=sandbox pour les tests)
//
// Si le fournisseur du pays n'est pas configuré, on essaie SMS_FALLBACK_PROVIDER
// (par défaut TWILIO), puis LOG : un SMS ne fait jamais échouer l'action
// métier qui l'a déclenché.
// ============================================================

const logProvider = {
  code: 'LOG',
  configured: () => true,
  async send(to, message) {
    console.log(`[SMS non envoyé — journalisé] à ${to} : ${message}`);
    return { sent: false, reason: 'LOG provider' };
  },
};

// Agrégateur HTTP générique : POST {SMS_API_URL} avec
// { to, message, sender } et l'en-tête Authorization: Bearer {SMS_API_KEY}.
// Si l'agrégateur retenu attend un autre format, n'adapter que cette fonction.
const genericHttpProvider = {
  code: 'GENERIC_HTTP',
  configured: () => !!(process.env.SMS_API_URL && process.env.SMS_API_KEY),
  async send(to, message) {
    const response = await fetch(process.env.SMS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.SMS_API_KEY}` },
      body: JSON.stringify({ to, message, sender: process.env.SMS_SENDER_ID || 'Maya' }),
    });
    if (!response.ok) return { sent: false, reason: `SMS HTTP ${response.status}` };
    return { sent: true };
  },
};

const twilioProvider = {
  code: 'TWILIO',
  configured: () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM),
  async send(to, message) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({ To: to, From: process.env.TWILIO_FROM, Body: message });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) return { sent: false, reason: `Twilio HTTP ${response.status}` };
    return { sent: true };
  },
};

const africasTalkingProvider = {
  code: 'AFRICASTALKING',
  configured: () => !!(process.env.AT_USERNAME && process.env.AT_API_KEY),
  async send(to, message) {
    const host = process.env.AT_ENV === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
    const form = { username: process.env.AT_USERNAME, to, message };
    if (process.env.AT_SENDER_ID) form.from = process.env.AT_SENDER_ID;
    const response = await fetch(`https://${host}/version1/messaging`, {
      method: 'POST',
      headers: { apiKey: process.env.AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form),
    });
    if (!response.ok) return { sent: false, reason: `Africa's Talking HTTP ${response.status}` };
    const data = await response.json().catch(() => null);
    const recipient = data?.SMSMessageData?.Recipients?.[0];
    if (recipient && recipient.statusCode && recipient.statusCode >= 400) {
      return { sent: false, reason: recipient.status || `statusCode ${recipient.statusCode}` };
    }
    return { sent: true };
  },
};

const PROVIDERS = {
  LOG: logProvider,
  GENERIC_HTTP: genericHttpProvider,
  TWILIO: twilioProvider,
  AFRICASTALKING: africasTalkingProvider,
};

// Fournisseur du pays s'il est configuré, sinon le fournisseur de secours
// (SMS_FALLBACK_PROVIDER, TWILIO par défaut), sinon LOG.
function resolveProvider(code) {
  const provider = PROVIDERS[code];
  if (provider && provider.configured()) return provider;
  const fallback = PROVIDERS[process.env.SMS_FALLBACK_PROVIDER || 'TWILIO'];
  if (fallback && fallback.configured()) return fallback;
  return logProvider;
}

module.exports = { resolveProvider, PROVIDERS };
