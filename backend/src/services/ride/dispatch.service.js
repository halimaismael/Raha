const prisma = require('../../config/db');
const { getRideSettings } = require('./pricing.service');
const { haversineKm } = require('./geo');
const { emit, driverRoom, emitRideUpdate, getIo } = require('./ride.events');
const { RIDE_INCLUDE, passengerView } = require('./ride.view');
const { notifyUser } = require('../../utils/notify.util');
const countryService = require('../country.service');

// ------------------------------------------------------------
// Attribution automatique des courses (type Uber/Bolt)
//
//  1. Le passager commande : la course passe en SEARCHING.
//  2. On cherche les chauffeurs EN LIGNE, LIBRES, du même pays, avec le bon
//     type de véhicule et une position récente, dans un rayon qui
//     s'élargit avec le temps (searchRadiusKm puis maxSearchRadiusKm).
//  3. La course est proposée au plus proche (à distance égale : le mieux
//     noté), qui a offerTimeoutSec secondes pour accepter.
//  4. Refus ou pas de réponse : on passe au suivant. Un chauffeur ne
//     reçoit jamais deux fois la même course, ni deux offres à la fois.
//  5. Au-delà de maxOffers chauffeurs sollicités ou de searchTimeoutSec
//     secondes : la course passe en NO_DRIVER et le passager est prévenu.
//
// Un balayage toutes les 2 secondes (startSweeper) gère les délais
// expirés et relance les recherches en attente — y compris après un
// redémarrage du serveur, puisque tout l'état est en base.
// ------------------------------------------------------------

const SWEEP_INTERVAL_MS = 2000;
// Rayon élargi après ce délai sans chauffeur trouvé
const RADIUS_EXPAND_AFTER_MS = 30 * 1000;

// Verrou en mémoire par course : évite deux attributions simultanées
// (les mises à jour en base restent de toute façon conditionnelles).
const locks = new Map();
async function withRideLock(rideId, fn) {
  const previous = locks.get(rideId) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  const chained = previous.then(() => current);
  locks.set(rideId, chained);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(rideId) === chained) locks.delete(rideId);
  }
}

function offerKey(o) {
  return o.independentDriverId ? `I:${o.independentDriverId}` : `A:${o.driverId}`;
}

// Chauffeurs disponibles, du plus proche au plus éloigné
async function findCandidates(ride, settings, excludedKeys) {
  const now = Date.now();
  const staleBefore = new Date(now - settings.locationStaleSec * 1000);
  const [presences, busyOffers] = await Promise.all([
    prisma.driverPresence.findMany({
      where: {
        countryId: ride.countryId,
        online: true,
        currentRideId: null,
        vehicleType: ride.vehicleType,
        locationUpdatedAt: { gte: staleBefore },
        lat: { not: null },
        lng: { not: null },
      },
      take: 1000,
    }),
    // Chauffeurs qui ont déjà une offre en attente (pour une autre course)
    prisma.rideOffer.findMany({
      where: { status: 'PENDING', expiresAt: { gt: new Date(now) } },
      select: { independentDriverId: true, driverId: true },
    }),
  ]);
  const busy = new Set(busyOffers.map(offerKey));
  const elapsed = now - new Date(ride.requestedAt).getTime();
  const radius = elapsed < RADIUS_EXPAND_AFTER_MS ? settings.searchRadiusKm : settings.maxSearchRadiusKm;

  const candidates = presences
    .filter((p) => !excludedKeys.has(offerKey(p)) && !busy.has(offerKey(p)))
    .map((p) => ({ presence: p, distanceKm: haversineKm(ride.pickupLat, ride.pickupLng, p.lat, p.lng) }))
    .filter((c) => c.distanceKm <= radius);
  if (!candidates.length) return [];

  // Départage par la note du chauffeur
  const indIds = candidates.map((c) => c.presence.independentDriverId).filter(Boolean);
  const agIds = candidates.map((c) => c.presence.driverId).filter(Boolean);
  const [inds, ags] = await Promise.all([
    indIds.length ? prisma.independentDriver.findMany({ where: { id: { in: indIds }, status: 'APPROVED', ...(ride.needs?.elles ? { OR: [{ isDemo: true }, { application: { program: 'ELLES' } }] } : {}) }, select: { id: true, ratingAvg: true } }) : [],
    agIds.length && !ride.needs?.elles ? prisma.driver.findMany({ where: { id: { in: agIds }, active: true }, select: { id: true, rating: true } }) : [],
  ]);
  const rating = new Map([
    ...inds.map((d) => [`I:${d.id}`, d.ratingAvg]),
    ...ags.map((d) => [`A:${d.id}`, d.rating]),
  ]);
  return candidates
    .filter((c) => rating.has(offerKey(c.presence))) // compte toujours actif / validé
    .sort((a, b) => (a.distanceKm - b.distanceKm) || (rating.get(offerKey(b.presence)) - rating.get(offerKey(a.presence))));
}

// Le chauffeur choisi dans la liste, s'il est toujours en ligne et libre
async function preferredCandidate(ride, settings, excluded) {
  const [kind, id] = String(ride.preferredDriverKey).split(':');
  if (!id || !['I', 'A'].includes(kind)) return [];
  const presence = await prisma.driverPresence.findUnique({ where: kind === 'I' ? { independentDriverId: id } : { driverId: id } });
  const staleBefore = new Date(Date.now() - settings.locationStaleSec * 1000);
  if (!presence || !presence.online || presence.currentRideId || presence.lat == null || presence.countryId !== ride.countryId) return [];
  if (!presence.locationUpdatedAt || presence.locationUpdatedAt < staleBefore || excluded.has(offerKey(presence))) return [];
  const busy = await prisma.rideOffer.findFirst({
    where: { status: 'PENDING', expiresAt: { gt: new Date() }, ...(kind === 'I' ? { independentDriverId: id } : { driverId: id }) },
  });
  if (busy) return [];
  return [{ presence, distanceKm: haversineKm(ride.pickupLat, ride.pickupLng, presence.lat, presence.lng) }];
}

// Résumé de la course envoyé au chauffeur avec l'offre
function offerPayload(ride, offer, settings, averageSpeedKmh) {
  const gross = ride.totalPrice + (ride.discount || 0);
  const commission = Math.round((gross * settings.commissionPercent) / 100);
  return {
    offerId: offer.id,
    expiresAt: offer.expiresAt,
    timeoutSec: settings.offerTimeoutSec,
    ride: {
      id: ride.id,
      reference: ride.reference,
      vehicleType: ride.vehicleType,
      pickup: { name: ride.pickupName, lat: ride.pickupLat, lng: ride.pickupLng, note: ride.pickupNote },
      dropoff: { name: ride.dropoffName, lat: ride.dropoffLat, lng: ride.dropoffLng },
      distanceKm: ride.distanceKm,
      durationMin: ride.durationMin,
      currency: ride.currency,
      total: ride.totalPrice,
      surgeX100: ride.surgeX100,
      paymentMethod: ride.paymentMethod,
      earningsNet: gross - commission,
      pickupDistanceKm: Math.round(offer.distanceKm * 10) / 10,
      pickupEtaMin: Math.max(1, Math.round(((offer.distanceKm * 1.3) / (averageSpeedKmh || 30)) * 60)),
      passengers: ride.passengers,
      needs: ride.needs || null,
      scheduledAt: ride.scheduledAt,
      passengerRating: ride.user ? Math.round((ride.user.ratingAvg ?? 5) * 10) / 10 : null,
    },
  };
}

async function markNoDriver(ride) {
  const updated = await prisma.ride.updateMany({
    where: { id: ride.id, status: 'SEARCHING' },
    data: { status: 'NO_DRIVER', cancelledAt: new Date(), cancelledBy: 'SYSTEM', cancelReason: 'Aucun chauffeur disponible' },
  });
  if (!updated.count) return;
  await closePendingOffers(ride.id, 'CANCELLED');
  const full = await prisma.ride.findUnique({ where: { id: ride.id }, include: RIDE_INCLUDE });
  emitRideUpdate(full, passengerView(full));
  await notifyUser(getIo(), {
    userId: ride.userId,
    title: 'Aucun chauffeur disponible',
    body: `Aucun chauffeur n'a pu prendre votre course ${ride.reference}. Réessayez dans quelques minutes.`,
  });
}

// Ferme les offres en attente d'une course et prévient les chauffeurs concernés
async function closePendingOffers(rideId, status, exceptOfferId = null) {
  const pending = await prisma.rideOffer.findMany({
    where: { rideId, status: 'PENDING', ...(exceptOfferId ? { id: { not: exceptOfferId } } : {}) },
  });
  if (!pending.length) return;
  await prisma.rideOffer.updateMany({
    where: { id: { in: pending.map((o) => o.id) }, status: 'PENDING' },
    data: { status, respondedAt: new Date() },
  });
  for (const o of pending) emit(driverRoom(o), 'ride:offer_closed', { offerId: o.id, rideId, reason: status });
}

// Propose la course au chauffeur suivant (ou conclut qu'il n'y en a pas)
async function dispatchNext(rideId) {
  return withRideLock(rideId, async () => {
    const ride = await prisma.ride.findUnique({
      where: { id: rideId },
      include: { offers: true, user: { select: { ratingAvg: true } } },
    });
    if (!ride || ride.status !== 'SEARCHING') return null;
    const now = Date.now();
    if (ride.offers.some((o) => o.status === 'PENDING' && o.expiresAt.getTime() > now)) return null; // en attente de réponse

    // Course réservée pour plus tard : la recherche démarre 15 minutes avant l'heure prévue
    const searchStart = ride.scheduledAt ? Math.max(ride.requestedAt.getTime(), ride.scheduledAt.getTime() - 15 * 60 * 1000) : ride.requestedAt.getTime();
    if (searchStart > now) return null;

    const settings = await getRideSettings(ride.countryId);
    const elapsed = now - searchStart;
    if (ride.offersCount >= settings.maxOffers || elapsed > settings.searchTimeoutSec * 1000) {
      await markNoDriver(ride);
      return null;
    }

    const excluded = new Set(ride.offers.map(offerKey));
    // Chauffeur choisi par le passager : il reçoit l'offre en premier
    let candidates = [];
    if (ride.preferredDriverKey && !ride.offers.length) {
      candidates = await preferredCandidate(ride, settings, excluded);
    }
    if (!candidates.length) candidates = await findCandidates(ride, settings, excluded);
    if (!candidates.length) return null; // le balayage réessaiera

    const { presence, distanceKm } = candidates[0];
    const offer = await prisma.rideOffer.create({
      data: {
        rideId: ride.id,
        independentDriverId: presence.independentDriverId,
        driverId: presence.driverId,
        vehicleId: presence.vehicleId,
        distanceKm,
        expiresAt: new Date(now + settings.offerTimeoutSec * 1000),
      },
    });
    await prisma.ride.update({ where: { id: ride.id }, data: { offersCount: { increment: 1 } } });

    const country = await countryService.getCountry(ride.countryId);
    const speed = countryService.averageSpeedKmh(country, ride.cityName);
    emit(driverRoom(presence), 'ride:offer', offerPayload(ride, offer, settings, speed));
    return offer;
  });
}

// Délai de réponse dépassé : l'offre expire et la course passe au suivant
async function expireOffers() {
  const expired = await prisma.rideOffer.findMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    take: 200,
  });
  for (const o of expired) {
    const res = await prisma.rideOffer.updateMany({ where: { id: o.id, status: 'PENDING' }, data: { status: 'EXPIRED' } });
    if (res.count) emit(driverRoom(o), 'ride:offer_closed', { offerId: o.id, rideId: o.rideId, reason: 'EXPIRED' });
  }
  return [...new Set(expired.map((o) => o.rideId))];
}

let sweeping = false;
async function sweep() {
  if (sweeping) return;
  sweeping = true;
  try {
    await expireOffers();
    const searching = await prisma.ride.findMany({
      where: { status: 'SEARCHING' },
      select: { id: true },
      orderBy: { requestedAt: 'asc' },
      take: 200,
    });
    for (const r of searching) {
      await dispatchNext(r.id).catch((err) => console.error('[dispatch]', err.message));
    }
  } catch (err) {
    console.error('[dispatch] balayage', err.message);
  } finally {
    sweeping = false;
  }
}

let timer = null;
function startSweeper() {
  if (timer) return;
  timer = setInterval(sweep, SWEEP_INTERVAL_MS);
  if (timer.unref) timer.unref();
}

function stopSweeper() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { dispatchNext, closePendingOffers, startSweeper, stopSweeper, sweep, withRideLock, findCandidates };
