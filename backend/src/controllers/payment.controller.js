const prisma = require('../config/db');
const countryService = require('../services/country.service');
const crypto = require('crypto');
const { getProvider, getGateway, providersForCountry } = require('../services/payment/providers');
const { normalizePhone } = require('../utils/phone');

// GET /api/payments/providers — fournisseurs de paiement du pays en contexte
// (en plus du paiement en espèces à bord, toujours disponible).
async function listProviders(req, res, next) {
  try {
    res.json({
      countryId: req.countryId,
      currency: req.country?.currency,
      providers: providersForCountry(req.country),
      cashOnBoard: true,
    });
  } catch (err) { next(err); }
}

// POST /api/payments/:bookingId/mobile-money/initiate  { phoneNumber, provider }
// Initialise un paiement mobile money via le fournisseur choisi, qui doit
// être proposé dans le pays de la réservation (voir Country.paymentProviders).
// Passerelle réelle (pawaPay, CinetPay, Stripe) si configurée, sinon simulée :
// voir src/services/payment/providers.js. Si la réponse contient redirectUrl,
// l'app ouvre cette page de paiement sécurisée.
async function initiateMobileMoney(req, res, next) {
  try {
    const { bookingId } = req.params;
    const { phoneNumber, provider: providerCode } = req.body;

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.userId !== req.auth.id) {
      return res.status(404).json({ message: "Réservation introuvable" });
    }

    const country = await countryService.getCountry(booking.countryId);
    const available = providersForCountry(country);
    if (available.length === 0) {
      return res.status(400).json({ message: "Aucun paiement mobile n'est encore disponible dans ce pays. Choisissez le paiement à bord." });
    }
    // Ancienne app : envoyait "HolluPay" -> on accepte le libellé comme le code
    const code = providerCode
      ? available.find((p) => p.code === providerCode || p.label.toLowerCase() === String(providerCode).toLowerCase())?.code
      : available[0].code;
    if (!code) {
      return res.status(400).json({ message: `Ce moyen de paiement n'est pas proposé dans ce pays. Disponibles : ${available.map((p) => p.label).join(', ')}` });
    }

    const phone = phoneNumber ? normalizePhone(phoneNumber, booking.countryId) : null;
    if (phoneNumber && !phone) {
      return res.status(400).json({ message: `Numéro invalide. Format attendu : ${country.dialCode} …` });
    }

    const adapter = getProvider(code, booking.countryId);
    let result;
    try {
      result = await adapter.initiate({
        amount: booking.totalPrice,
        currency: booking.currency,
        currencyDecimals: country.currencyDecimals,
        phoneNumber: phone,
        reference: booking.reference,
        description: `Maya ${booking.reference}`,
        lang: req.headers['accept-language']?.slice(0, 2),
      });
    } catch (err) {
      console.error(`Paiement ${code} (${adapter.gateway}) :`, err.message, err.details || '');
      return res.status(err.statusCode || 502).json({ message: err.statusCode === 400 ? err.message : "Le paiement n'a pas pu être lancé. Réessayez ou payez à bord." });
    }

    const payment = await prisma.payment.update({
      where: { bookingId },
      data: {
        method: 'MOBILE_MONEY',
        provider: code,
        phoneNumber: phone,
        transactionRef: result.transactionRef,
        status: 'PENDING',
      },
    });

    res.json({ message: result.message, redirectUrl: result.redirectUrl || null, simulated: !!adapter.simulated, payment });
  } catch (err) { next(err); }
}

// Applique un statut de paiement (idempotent) à la réservation.
async function applyPaymentStatus(req, payment, status) {
  if (!payment || status === 'PENDING' || payment.status === status) return payment;
  if (payment.status === 'PAID') return payment; // un paiement encaissé ne redevient jamais impayé
  const updatedPayment = await prisma.payment.update({ where: { id: payment.id }, data: { status } });
  const booking = await prisma.booking.update({
    where: { id: payment.bookingId },
    data: { paymentStatus: status, status: status === 'PAID' ? 'CONFIRMED' : 'PENDING' },
  });
  try {
    if (booking.agencyId) req.app.get('io').to(`agency:${booking.agencyId}`).emit('booking:updated', booking);
  } catch (e) { /* ignore */ }
  return updatedPayment;
}

// Relit le statut d'un paiement auprès de sa passerelle réelle (si elle existe).
async function refreshPayment(req, payment) {
  if (!payment || payment.status !== 'PENDING' || !payment.transactionRef || !payment.provider) return payment;
  const booking = await prisma.booking.findUnique({ where: { id: payment.bookingId }, select: { countryId: true } });
  const adapter = getProvider(payment.provider, booking?.countryId);
  if (!adapter || adapter.simulated) return payment;
  try {
    return await applyPaymentStatus(req, payment, await adapter.verify(payment.transactionRef));
  } catch (err) {
    console.error('Vérification paiement :', err.message);
    return payment;
  }
}

// Comparaison en temps constant du secret du webhook simulé
function sameSecret(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// POST /api/payments/webhook?gateway=PAWAPAY|CINETPAY|STRIPE
// Callback d'une passerelle réelle : on ne lit que la référence, puis on
// redemande le statut à la passerelle (un faux appel ne peut rien valider).
//
// Sans ?gateway : webhook du mode simulé { transactionRef, status }. Il exige
// l'en-tête X-Webhook-Secret = PAYMENT_WEBHOOK_SECRET ; sans ce secret, il
// n'est accepté qu'en dehors de la production.
async function paymentWebhook(req, res, next) {
  try {
    const gateway = getGateway(req.query.gateway);
    if (gateway) {
      const ref = gateway.refFromWebhook(req);
      const payment = ref ? await prisma.payment.findFirst({ where: { transactionRef: String(ref) } }) : null;
      if (!payment) return res.status(200).json({ received: true, ignored: true });
      await applyPaymentStatus(req, payment, await gateway.verify(String(ref)));
      return res.json({ received: true });
    }

    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (secret ? !sameSecret(req.headers['x-webhook-secret'], secret) : process.env.NODE_ENV === 'production') {
      return res.status(401).json({ message: 'Webhook non autorisé' });
    }
    const adapter = getProvider(req.query.provider) || getProvider('HOLLUPAY');
    const { transactionRef, success } = adapter.parseWebhook(req.body);
    const payment = await prisma.payment.findFirst({ where: { transactionRef } });
    if (!payment) return res.status(404).json({ message: "Paiement introuvable" });
    await applyPaymentStatus(req, payment, success ? 'PAID' : 'FAILED');
    res.json({ received: true });
  } catch (err) { next(err); }
}

// GET /api/payments/:bookingId/status — l'app interroge le statut après le paiement
async function paymentStatus(req, res, next) {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.bookingId }, include: { payment: true } });
    if (!booking || booking.userId !== req.auth.id) return res.status(404).json({ message: "Réservation introuvable" });
    const payment = await refreshPayment(req, booking.payment);
    res.json({ bookingId: booking.id, reference: booking.reference, payment });
  } catch (err) { next(err); }
}

// GET /api/payments/return?ref=... — page de retour après une page de paiement
// hébergée (CinetPay, Stripe). Vérifie le paiement puis invite à revenir dans l'app.
async function paymentReturn(req, res, next) {
  try {
    const ref = String(req.query.ref || '');
    const payment = ref ? await prisma.payment.findFirst({ where: { transactionRef: ref } }) : null;
    const updated = await refreshPayment(req, payment);
    const paid = updated?.status === 'PAID';
    const title = paid ? 'Paiement reçu ✅' : updated?.status === 'FAILED' ? 'Paiement non abouti' : 'Paiement en cours de vérification';
    res.set('Content-Type', 'text/html; charset=utf-8').send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maya</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 24px;color:#1f2937">
<h2>${title}</h2><p>Vous pouvez fermer cette page et revenir dans l'application Maya.</p>
<p style="color:#6b7280">You can close this page and return to the Maya app.</p></body></html>`);
  } catch (err) { next(err); }
}

// PATCH /api/payments/:bookingId/cash-confirm  (agence confirme paiement à bord)
async function confirmCashPayment(req, res, next) {
  try {
    const { bookingId } = req.params;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.agencyId !== req.auth.agencyId) {
      return res.status(404).json({ message: "Réservation introuvable" });
    }
    await prisma.payment.update({
      where: { bookingId },
      data: { status: 'PAID' },
    });
    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: { paymentStatus: 'PAID' },
    });
    try {
      req.app.get('io').to(`agency:${booking.agencyId}`).emit('booking:updated', updated);
    } catch (e) { /* ignore */ }
    res.json(updated);
  } catch (err) { next(err); }
}

module.exports = { listProviders, initiateMobileMoney, paymentWebhook, paymentStatus, paymentReturn, confirmCashPayment };
