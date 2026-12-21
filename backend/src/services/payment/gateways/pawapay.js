// pawaPay — mobile money "push" (le client valide sur son téléphone).
// Doc : https://docs.pawapay.io/v2/docs/deposits
// Variables : PAWAPAY_API_TOKEN, PAWAPAY_ENV (sandbox | production)
// Callback à déclarer dans le tableau de bord pawaPay :
//   https://<API>/api/payments/webhook?gateway=PAWAPAY
const crypto = require('crypto');
const { requestJson, toMajor, GatewayError } = require('./http');

const baseUrl = () => (process.env.PAWAPAY_ENV === 'production' ? 'https://api.pawapay.io' : 'https://api.sandbox.pawapay.io');
const headers = () => ({ Authorization: `Bearer ${process.env.PAWAPAY_API_TOKEN}` });

module.exports = {
  code: 'PAWAPAY',
  configured: () => !!process.env.PAWAPAY_API_TOKEN,

  // route : { provider: 'MTN_MOMO_BEN', decimals: 0 }
  async initiate({ amount, currency, currencyDecimals, phoneNumber, route }) {
    if (!phoneNumber) throw Object.assign(new Error('Numéro Mobile Money requis'), { statusCode: 400 });
    const depositId = crypto.randomUUID();
    const { ok, status, data } = await requestJson(`${baseUrl()}/v2/deposits`, {
      method: 'POST',
      headers: headers(),
      body: {
        depositId,
        amount: toMajor(amount, currencyDecimals, route.decimals ?? 0),
        currency,
        payer: { type: 'MMO', accountDetails: { phoneNumber: phoneNumber.replace(/^\+/, ''), provider: route.provider } },
      },
    });
    // HTTP 500 sans statut : le dépôt a peut-être été créé -> on garde la référence et on vérifiera
    if (!ok && status < 500) throw new GatewayError(data?.failureReason?.failureMessage || `pawaPay HTTP ${status}`, data);
    if (data?.status === 'REJECTED') throw new GatewayError(data.failureReason?.failureMessage || 'Paiement refusé par l’opérateur', data);
    return {
      transactionRef: depositId,
      message: 'Paiement initié. Validez la transaction sur votre téléphone.',
      redirectUrl: data?.authorizationUrl || null,
    };
  },

  // Statut réel, toujours relu chez pawaPay (on ne se fie pas au corps du callback)
  async verify(transactionRef) {
    const { ok, data } = await requestJson(`${baseUrl()}/v2/deposits/${encodeURIComponent(transactionRef)}`, { headers: headers() });
    if (!ok || data?.status !== 'FOUND') return 'PENDING';
    const s = data.data?.status;
    if (s === 'COMPLETED') return 'PAID';
    if (s === 'FAILED') return 'FAILED';
    return 'PENDING'; // ACCEPTED, PROCESSING, IN_RECONCILIATION...
  },

  refFromWebhook: (req) => req.body?.depositId,
};
