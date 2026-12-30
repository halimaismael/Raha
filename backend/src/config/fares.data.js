// ============================================================
// Tarifs par défaut des courses à la demande (type Uber/Bolt).
//
// Utilisés tant que l'équipe Raha n'a pas saisi de grille dans Raha Ops
// (table fare_rules, page « Tarifs des courses »). Une grille en base,
// pour le pays ou pour une ville, remplace toujours ces valeurs.
//
// ⚠️ VALEURS INDICATIVES, À VALIDER PAYS PAR PAYS avant l'ouverture :
// elles sont dérivées d'un niveau de prix (palier) et d'un taux de change
// approximatif vers le dollar. Seules les Comores ont une grille saisie à
// la main.
// ============================================================

// Paliers de prix, en dollars US (unité majeure)
const TIERS = {
  // Afrique, Yémen, Syrie, Cuba : courses bon marché
  LOW: { baseFare: 0.5, perKm: 0.3, perMinute: 0.05, minimumFare: 1.2, bookingFee: 0, cancellationFee: 0.5 },
  // Pacifique, Cabo Verde
  MID: { baseFare: 1.5, perKm: 0.8, perMinute: 0.15, minimumFare: 3, bookingFee: 0, cancellationFee: 1.5 },
  // Europe (France, Vatican, Saint-Marin, Liechtenstein)
  HIGH: { baseFare: 4, perKm: 1.8, perMinute: 0.4, minimumFare: 9, bookingFee: 1, cancellationFee: 5 },
};

// Unités de devise pour 1 dollar US (approximatif, à mettre à jour)
const USD_RATE = {
  KMF: 450, CUP: 120, ERN: 15, SOS: 570, LYD: 4.8, YER: 530, BIF: 2900, XAF: 600, XOF: 600,
  CDF: 2850, GNF: 8600, CVE: 100, SLE: 22.5, EUR: 0.92, CHF: 0.88, AUD: 1.5, USD: 1,
  WST: 2.7, TOP: 2.35, SBD: 8.4, VUV: 119, ETB: 125, SYP: 13000,
};

const COUNTRY_TIER = {
  CV: 'MID', NR: 'MID', TV: 'MID', KI: 'MID', PW: 'MID', FM: 'MID', MH: 'MID', WS: 'MID', TO: 'MID', SB: 'MID', VU: 'MID',
  VA: 'HIGH', SM: 'HIGH', LI: 'HIGH', FR: 'HIGH',
};

// Grilles saisies à la main (unité MINEURE de la devise), par pays.
const COUNTRY_OVERRIDES = {
  // Comores : prise en charge 300 KMF, 150 KMF/km, 15 KMF/min, minimum 500 KMF, arrondi à 50 KMF
  KM: { baseFare: 300, perKm: 150, perMinute: 15, minimumFare: 500, bookingFee: 0, cancellationFee: 300, roundingUnit: 50 },
};

// Coefficient appliqué selon le type de véhicule (TAXI = référence)
const VEHICLE_FACTOR = { TAXI: 1, VOITURE: 1.3, CAMION: 2.5 };

// Types de véhicule proposés en course à la demande (le BUS reste sur les trajets programmés)
const RIDE_VEHICLE_TYPES = ['TAXI', 'VOITURE', 'CAMION'];

// Numéros d'urgence connus avec certitude ; les autres pays se règlent dans
// Raha Ops (Réglages des courses). Sans numéro, le bouton SOS alerte
// l'équipe Raha et partage la position, sans proposer d'appel.
const EMERGENCY_NUMBERS = { VA: '112', SM: '112', LI: '112' };

// Arrondi "propre" : 1, 5, 10, 50, 100... selon l'ordre de grandeur du minimum
function defaultRoundingUnit(minimumFareMinor) {
  if (minimumFareMinor <= 0) return 1;
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(minimumFareMinor)) - 1);
  return unit;
}

// Grille par défaut pour un pays et un type de véhicule, en unité mineure.
function defaultFare(country, vehicleType) {
  const factor = VEHICLE_FACTOR[vehicleType] || 1;
  const decimals = country.currencyDecimals ?? 0;
  const override = COUNTRY_OVERRIDES[country.id];
  let fare;
  if (override) {
    fare = { ...override };
  } else {
    const tier = TIERS[COUNTRY_TIER[country.id] || 'LOW'];
    const rate = USD_RATE[country.currency] || 1;
    const toMinor = (usd) => Math.round(usd * rate * 10 ** decimals);
    fare = {
      baseFare: toMinor(tier.baseFare),
      perKm: toMinor(tier.perKm),
      perMinute: toMinor(tier.perMinute),
      minimumFare: toMinor(tier.minimumFare),
      bookingFee: toMinor(tier.bookingFee),
      cancellationFee: toMinor(tier.cancellationFee),
    };
    fare.roundingUnit = defaultRoundingUnit(fare.minimumFare);
  }
  const scaled = {};
  for (const key of ['baseFare', 'perKm', 'perMinute', 'minimumFare']) scaled[key] = Math.round(fare[key] * factor);
  return {
    id: null,
    countryId: country.id,
    cityId: null,
    vehicleType,
    currency: country.currency,
    ...scaled,
    bookingFee: fare.bookingFee,
    cancellationFee: fare.cancellationFee,
    freeCancellationMinutes: 2,
    roundingUnit: fare.roundingUnit,
    surgeEnabled: true,
    maxSurgeX100: 200,
    manualSurgeX100: null,
    active: true,
    isDefault: true,
  };
}

const DEFAULT_RIDE_SETTINGS = {
  enabled: true,
  offerTimeoutSec: 20,
  searchRadiusKm: 5,
  maxSearchRadiusKm: 15,
  maxOffers: 10,
  searchTimeoutSec: 180,
  locationStaleSec: 120,
  commissionPercent: 15,
  emergencyNumber: null,
};

function defaultRideSettings(countryId) {
  return { countryId, ...DEFAULT_RIDE_SETTINGS, emergencyNumber: EMERGENCY_NUMBERS[countryId] || null, isDefault: true };
}

module.exports = { RIDE_VEHICLE_TYPES, defaultFare, defaultRideSettings, VEHICLE_FACTOR, USD_RATE };
