const jwt = require('jsonwebtoken');
const prisma = require('../../config/db');
const { defaultFare, defaultRideSettings, RIDE_VEHICLE_TYPES } = require('../../config/fares.data');
const { haversineKm } = require('./geo');

// ------------------------------------------------------------
// Prix des courses à la demande, toujours en ENTIERS (unité mineure de la
// devise du pays) :
//   sous-total = max(minimum, prise en charge + km x prix/km + min x prix/min)
//                x majoration + frais de service
//   total      = sous-total - réduction du code promo, arrondi (roundingUnit)
// ------------------------------------------------------------

// Grille applicable : ville > pays > valeurs par défaut (config/fares.data.js)
async function resolveFare(country, vehicleType, cityId) {
  const rules = await prisma.fareRule.findMany({
    where: { countryId: country.id, vehicleType, active: true, OR: [{ cityId: null }, ...(cityId ? [{ cityId }] : [])] },
  });
  const cityRule = cityId ? rules.find((r) => r.cityId === cityId) : null;
  const countryRule = rules.find((r) => r.cityId === null);
  return cityRule || countryRule || defaultFare(country, vehicleType);
}

async function getRideSettings(countryId) {
  const row = await prisma.rideSettings.findUnique({ where: { countryId } });
  return row ? { ...defaultRideSettings(countryId), ...row, isDefault: false } : defaultRideSettings(countryId);
}

function roundTo(amount, unit) {
  if (!unit || unit <= 1) return Math.round(amount);
  return Math.round(amount / unit) * unit;
}

// Majoration en cas de forte demande : rapport entre la demande non
// satisfaite (courses en recherche ou restées sans chauffeur ces 10 dernières
// minutes) et les chauffeurs libres autour du point de départ. x1,0 tant qu'il y a
// assez de chauffeurs, puis +0,1 par palier, plafonnée par la grille.
async function computeSurgeX100(fare, country, pickup, settings) {
  if (fare.manualSurgeX100) return Math.max(100, fare.manualSurgeX100);
  if (!fare.surgeEnabled) return 100;
  const radius = settings.maxSearchRadiusKm;
  const since = new Date(Date.now() - 10 * 60 * 1000);
  const staleBefore = new Date(Date.now() - settings.locationStaleSec * 1000);
  const [recentRides, drivers] = await Promise.all([
    prisma.ride.findMany({
      // Demande non satisfaite : courses en recherche + courses restées sans chauffeur récemment
      where: {
        countryId: country.id, vehicleType: fare.vehicleType,
        OR: [{ status: 'SEARCHING' }, { status: 'NO_DRIVER', requestedAt: { gte: since } }],
      },
      select: { pickupLat: true, pickupLng: true },
      take: 500,
    }),
    prisma.driverPresence.findMany({
      where: {
        countryId: country.id, online: true, currentRideId: null, vehicleType: fare.vehicleType,
        locationUpdatedAt: { gte: staleBefore },
      },
      select: { lat: true, lng: true },
      take: 500,
    }),
  ]);
  const near = (p) => p.lat != null && haversineKm(pickup.lat, pickup.lng, p.lat, p.lng) <= radius;
  const demand = recentRides.filter((r) => near({ lat: r.pickupLat, lng: r.pickupLng })).length + 1;
  const supply = drivers.filter(near).length;
  const ratio = demand / Math.max(supply, 1);
  if (ratio <= 1.5) return 100;
  const raw = 100 + Math.ceil((ratio - 1.5) * 2) * 10; // +0,1 par demi-point de ratio
  return Math.min(raw, Math.max(100, fare.maxSurgeX100));
}

// Calcul détaillé (sans promo)
function computeBreakdown(fare, distanceKm, durationMin, surgeX100) {
  const baseFare = fare.baseFare;
  const distanceFare = Math.round(fare.perKm * distanceKm);
  const timeFare = Math.round(fare.perMinute * durationMin);
  const raw = Math.max(fare.minimumFare, baseFare + distanceFare + timeFare);
  const surged = Math.round((raw * surgeX100) / 100);
  const subtotal = roundTo(surged + (fare.bookingFee || 0), fare.roundingUnit);
  return { baseFare, distanceFare, timeFare, bookingFee: fare.bookingFee || 0, surgeX100, subtotal };
}

// ---- Devis signé ----
// L'estimation renvoie un jeton signé contenant le prix : à la commande, si
// le jeton est valide et correspond aux mêmes points, ce prix est garanti
// au passager (même si la demande a augmenté entre-temps).
const QUOTE_TTL_SEC = 5 * 60;
function quoteSecret() {
  return `${process.env.JWT_SECRET || 'dev_secret'}:ride-quote`;
}

function signQuote(payload) {
  return jwt.sign(payload, quoteSecret(), { expiresIn: QUOTE_TTL_SEC });
}

function verifyQuote(token) {
  try {
    return jwt.verify(token, quoteSecret());
  } catch {
    return null;
  }
}

module.exports = {
  resolveFare, getRideSettings, computeSurgeX100, computeBreakdown, roundTo, signQuote, verifyQuote,
  RIDE_VEHICLE_TYPES, QUOTE_TTL_SEC,
};
