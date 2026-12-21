const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/payment.controller');
const { requireAuth } = require('../middleware/auth');

// Fournisseurs de paiement disponibles dans le pays en contexte (public)
router.get('/providers', ctrl.listProviders);

// Callback des passerelles de paiement (public, appelé par un service externe).
// CinetPay envoie un formulaire (urlencoded), les autres du JSON.
router.post('/webhook', express.urlencoded({ extended: false }), ctrl.paymentWebhook);

// Page de retour après une page de paiement hébergée (CinetPay, Stripe)
router.get('/return', ctrl.paymentReturn);

// Usager : statut à jour du paiement de sa réservation
router.get('/:bookingId/status', requireAuth(['USER']), ctrl.paymentStatus);

// Usager : initie un paiement mobile money pour sa réservation
router.post('/:bookingId/mobile-money/initiate', requireAuth(['USER']), ctrl.initiateMobileMoney);

// Agence : confirme un paiement en espèces à bord
router.patch('/:bookingId/cash-confirm', requireAuth(['AGENCY_ADMIN']), ctrl.confirmCashPayment);

module.exports = router;
