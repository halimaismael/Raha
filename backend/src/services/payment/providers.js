// ============================================================
// Fournisseurs de paiement — un fournisseur (ou plusieurs) par pays.
//
// Le mobile money varie d'un pays à l'autre (MVola / Huri Money aux Comores,
// Orange Money / Moov / Wave en Afrique de l'Ouest, M-Pesa en RD Congo,
// Telebirr en Éthiopie...). Chaque pays liste ses fournisseurs dans
// Country.paymentProviders ; chaque code ci-dessous pointe vers un
// "adaptateur" qui sait initier un paiement et lire le retour (webhook).
//
// Un fournisseur passe par une passerelle réelle (pawaPay, CinetPay, Stripe)
// quand ses clés sont configurées ; sinon il reste simulé (voir plus bas).
// ============================================================

// Libellés affichés dans l'app
const PROVIDER_LABELS = {
  HOLLUPAY: 'HolluPay',
  MVOLA: 'MVola',
  HURI_MONEY: 'Huri Money',
  ORANGE_MONEY: 'Orange Money',
  MTN_MOMO: 'MTN Mobile Money',
  MOOV_MONEY: 'Moov Money',
  AIRTEL_MONEY: 'Airtel Money',
  WAVE: 'Wave',
  MPESA: 'M-Pesa',
  TMONEY: 'T-Money',
  FLOOZ: 'Flooz',
  ECOCASH: 'EcoCash',
  LUMICASH: 'Lumicash',
  EVC_PLUS: 'EVC Plus',
  ZAAD: 'Zaad',
  SAHAL: 'Sahal',
  SADAD: 'Sadad',
  TELEBIRR: 'Telebirr',
  AFRIMONEY: 'Afrimoney',
  TRANSFERMOVIL: 'Transfermóvil',
  ENZONA: 'EnZona',
  SYRIATEL_CASH: 'Syriatel Cash',
  MTN_CASH: 'MTN Cash',
  CARD: 'Carte bancaire',
};

// Adaptateur simulé : génère une référence de transaction factice. Le
// paiement reste PENDING jusqu'à l'appel du webhook (POST /api/payments/webhook),
// protégé par PAYMENT_WEBHOOK_SECRET (voir payment.controller.js).
function simulatedAdapter(code) {
  return {
    code,
    gateway: 'SIMULATED',
    label: PROVIDER_LABELS[code] || code,
    simulated: true,
    async initiate({ amount, currency, phoneNumber, reference }) {
      return {
        transactionRef: `${code}-${Date.now()}`,
        message: "Paiement initié. Confirmez la transaction sur votre téléphone (USSD/notification).",
        debug: { amount, currency, phoneNumber, reference },
      };
    },
    async verify() { return 'PENDING'; },
    // Corps attendu : { transactionRef, status: 'SUCCESS' | 'FAILED' }
    parseWebhook(body) {
      return { transactionRef: body.transactionRef, success: body.status === 'SUCCESS' };
    },
  };
}

// ------------------------------------------------------------
// Passerelles réelles. Chacune s'active dès que ses clés sont présentes
// dans les variables d'environnement ; sinon le moyen de paiement reste simulé.
//
//   PAWAPAY  : mobile money "push" (validation sur le téléphone)
//   CINETPAY : page de paiement mobile money (Afrique francophone)
//   STRIPE   : carte bancaire (Europe, Pacifique, Cabo Verde)
//
// Comores (HolluPay, MVola, Huri Money), Cuba, Somalie, Libye, Burundi,
// Syrie... : pas de passerelle publique connue, à brancher au cas par cas
// quand un contrat est signé (ajouter une entrée dans ROUTES).
// ------------------------------------------------------------
const GATEWAYS = {
  PAWAPAY: require('./gateways/pawapay'),
  CINETPAY: require('./gateways/cinetpay'),
  STRIPE: require('./gateways/stripe'),
};

// pays -> code fournisseur -> passerelle (+ paramètres propres à la passerelle)
// Opérateurs pawaPay : https://docs.pawapay.io/v2/docs/providers
const PAWAPAY_ROUTES = {
  BJ: { MTN_MOMO: { provider: 'MTN_MOMO_BEN' }, MOOV_MONEY: { provider: 'MOOV_BEN' } },
  CF: { ORANGE_MONEY: { provider: 'ORANGE_CAF' } },
  CG: { MTN_MOMO: { provider: 'MTN_MOMO_COG' }, AIRTEL_MONEY: { provider: 'AIRTEL_COG' } },
  CD: {
    MPESA: { provider: 'VODACOM_MPESA_COD', decimals: 0 },
    ORANGE_MONEY: { provider: 'ORANGE_COD', decimals: 2 },
    AIRTEL_MONEY: { provider: 'AIRTEL_COD', decimals: 2 },
  },
  ET: { TELEBIRR: { provider: 'TELEBIRR_ETH', decimals: 2 }, MPESA: { provider: 'MPESA_ETH', decimals: 2 } },
  SL: { ORANGE_MONEY: { provider: 'ORANGE_SLE', decimals: 2 } },
};
// Pays couverts par le compte CinetPay (modifiable sans toucher au code)
const cinetpayCountries = () => (process.env.CINETPAY_COUNTRIES || 'TG,ML,GN,NE,TD,GW').split(',').map((x) => x.trim().toUpperCase());

function routeFor(countryId, code) {
  const pawa = PAWAPAY_ROUTES[countryId]?.[code];
  if (pawa && GATEWAYS.PAWAPAY.configured()) return { gateway: GATEWAYS.PAWAPAY, params: pawa };
  if (code === 'CARD' && GATEWAYS.STRIPE.configured()) return { gateway: GATEWAYS.STRIPE, params: {} };
  if (code !== 'CARD' && !pawa && cinetpayCountries().includes(countryId) && GATEWAYS.CINETPAY.configured()) {
    return { gateway: GATEWAYS.CINETPAY, params: {} };
  }
  return null;
}

// Adaptateur réel : même interface que simulatedAdapter, branché sur une passerelle.
function gatewayAdapter(code, { gateway, params }) {
  return {
    code,
    gateway: gateway.code,
    label: PROVIDER_LABELS[code] || code,
    simulated: false,
    initiate: (input) => gateway.initiate({ ...input, route: params }),
    verify: (ref) => gateway.verify(ref),
  };
}

// Adaptateur du fournisseur `code` dans le pays `countryId`.
function getProvider(code, countryId) {
  if (!PROVIDER_LABELS[code]) return null;
  const route = countryId ? routeFor(countryId, code) : null;
  return route ? gatewayAdapter(code, route) : simulatedAdapter(code);
}

// Passerelle par son code (webhooks : ?gateway=PAWAPAY)
function getGateway(code) {
  return GATEWAYS[String(code || '').toUpperCase()] || null;
}

// Fournisseurs disponibles dans un pays (dans l'ordre de préférence du pays).
function providersForCountry(country) {
  return (country?.paymentProviders || [])
    .map((code) => getProvider(code, country.id))
    .filter(Boolean)
    .map(({ code, label, simulated, gateway }) => ({ code, label, simulated, gateway }));
}

module.exports = { getProvider, getGateway, providersForCountry, PROVIDER_LABELS };
