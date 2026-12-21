// CinetPay — page de paiement hébergée (mobile money + carte), Afrique francophone.
// Doc : https://docs.cinetpay.com/api/1.0-en/checkout/initialisation
// Variables : CINETPAY_API_KEY, CINETPAY_SITE_ID, PUBLIC_API_URL
// Devises acceptées par CinetPay : XOF, XAF, CDF, GNF, USD (selon le pays du compte).
const crypto = require('crypto');
const { requestJson, toMajor, GatewayError } = require('./http');

const API = 'https://api-checkout.cinetpay.com/v2';
const publicUrl = () => (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');

module.exports = {
  code: 'CINETPAY',
  configured: () => !!(process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID && process.env.PUBLIC_API_URL),

  async initiate({ amount, currency, currencyDecimals, reference, description, lang }) {
    const transactionId = `RAHA${reference}${crypto.randomBytes(3).toString('hex')}`.replace(/[^A-Za-z0-9]/g, '');
    // CinetPay : montant entier, multiple de 5 (sauf USD)
    let major = Number(toMajor(amount, currencyDecimals, currency === 'USD' ? 2 : 0));
    if (currency !== 'USD') major = Math.ceil(major / 5) * 5;
    const { ok, status, data } = await requestJson(`${API}/payment`, {
      method: 'POST',
      body: {
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: transactionId,
        amount: major,
        currency,
        description: String(description || `Reservation ${reference}`).replace(/[#/$_&]/g, ' '),
        notify_url: `${publicUrl()}/api/payments/webhook?gateway=CINETPAY`,
        return_url: `${publicUrl()}/api/payments/return?ref=${transactionId}`,
        channels: 'MOBILE_MONEY',
        lang: lang === 'en' ? 'en' : 'fr',
      },
    });
    if (!ok || !data?.data?.payment_url) throw new GatewayError(data?.description || data?.message || `CinetPay HTTP ${status}`, data);
    return {
      transactionRef: transactionId,
      message: 'Finalisez le paiement sur la page sécurisée CinetPay.',
      redirectUrl: data.data.payment_url,
    };
  },

  async verify(transactionRef) {
    const { data } = await requestJson(`${API}/payment/check`, {
      method: 'POST',
      body: { apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: transactionRef },
    });
    const s = data?.data?.status;
    if (s === 'ACCEPTED') return 'PAID';
    if (s === 'REFUSED' || s === 'CANCELED' || s === 'CANCELLED') return 'FAILED';
    return 'PENDING';
  },

  // Notification CinetPay : formulaire avec cpm_trans_id
  refFromWebhook: (req) => req.body?.cpm_trans_id || req.body?.transaction_id,
};
