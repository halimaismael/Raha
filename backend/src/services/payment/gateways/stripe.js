// Stripe Checkout — paiement par carte (Europe, Pacifique, Cabo Verde...).
// Variables : STRIPE_SECRET_KEY, PUBLIC_API_URL
// Webhook à déclarer chez Stripe (événement checkout.session.completed) :
//   https://<API>/api/payments/webhook?gateway=STRIPE
// Le statut est toujours relu via l'API Stripe : le corps du webhook n'est pas cru sur parole.
const { requestJson, GatewayError } = require('./http');

const API = 'https://api.stripe.com/v1';
const headers = () => ({ Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` });
const publicUrl = () => (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');

module.exports = {
  code: 'STRIPE',
  configured: () => !!(process.env.STRIPE_SECRET_KEY && process.env.PUBLIC_API_URL),

  // Les montants Raha sont déjà en unité mineure, comme ceux de Stripe.
  async initiate({ amount, currency, reference, description }) {
    const { ok, status, data } = await requestJson(`${API}/checkout/sessions`, {
      method: 'POST',
      headers: headers(),
      form: {
        mode: 'payment',
        client_reference_id: reference,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': currency.toLowerCase(),
        'line_items[0][price_data][unit_amount]': String(amount),
        'line_items[0][price_data][product_data][name]': description || `Raha ${reference}`,
        success_url: `${publicUrl()}/api/payments/return?ref={CHECKOUT_SESSION_ID}`,
        cancel_url: `${publicUrl()}/api/payments/return?ref={CHECKOUT_SESSION_ID}`,
        'metadata[reference]': reference,
      },
    });
    if (!ok || !data?.url) throw new GatewayError(data?.error?.message || `Stripe HTTP ${status}`, data);
    return { transactionRef: data.id, message: 'Finalisez le paiement par carte sur la page sécurisée.', redirectUrl: data.url };
  },

  async verify(transactionRef) {
    const { ok, data } = await requestJson(`${API}/checkout/sessions/${encodeURIComponent(transactionRef)}`, { headers: headers() });
    if (!ok) return 'PENDING';
    if (data.payment_status === 'paid' || data.payment_status === 'no_payment_required') return 'PAID';
    if (data.status === 'expired') return 'FAILED';
    return 'PENDING';
  },

  refFromWebhook: (req) => req.body?.data?.object?.id,
};
