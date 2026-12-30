const crypto = require('crypto');
const prisma = require('../config/db');
const countryService = require('../services/country.service');
const { formatMoney } = require('../utils/money');
const { formatDateTime } = require('../utils/datetime');
const { notifyUser, notifyIndependentDriver, notifyDriver } = require('../utils/notify.util');
const { routeEstimate, nearestCity, pathLengthKm, isValidPoint, toPoint, haversineKm } = require('../services/ride/geo');
const {
  resolveFare, getRideSettings, computeSurgeX100, computeBreakdown, roundTo, signQuote, verifyQuote, RIDE_VEHICLE_TYPES,
} = require('../services/ride/pricing.service');
const { evaluatePromo, redeemPromo } = require('../services/ride/promo.service');
const { dispatchNext, closePendingOffers, withRideLock } = require('../services/ride/dispatch.service');
const presence = require('../services/ride/presence.service');
const { emit, driverRoom, driverIdentity, emitRideUpdate, getIo } = require('../services/ride/ride.events');
const {
  RIDE_INCLUDE, ACTIVE_STATUSES, DRIVER_ACTIVE_STATUSES, passengerView, driverView,
} = require('../services/ride/ride.view');

const { httpError } = presence;

// ============================================================
// Courses à la demande (type Uber/Bolt) — passager et chauffeur.
// La réservation via agences (bookings) n'est pas concernée.
// ============================================================

async function nextRideReference() {
  const rows = await prisma.$queryRaw`SELECT nextval('raha_ride_ref_seq') AS n`;
  return `RAHA-RD-${String(Number(rows[0].n)).padStart(8, '0')}`;
}

function money(amount, ride, country) {
  return formatMoney(amount, ride.currency, country?.currencyDecimals ?? 0, country?.defaultLocale || 'fr');
}

async function loadRide(id) {
  return prisma.ride.findUnique({ where: { id }, include: RIDE_INCLUDE });
}

function isRideDriver(auth, ride) {
  return (auth.role === 'INDEPENDENT_DRIVER' && ride.independentDriverId === auth.id)
    || (auth.role === 'AGENCY_DRIVER' && ride.driverId === auth.id);
}

async function viewFor(auth, ride) {
  if (auth.role === 'USER') return passengerView(ride);
  const settings = await getRideSettings(ride.countryId);
  return driverView(ride, settings.commissionPercent);
}

async function broadcast(ride) {
  emitRideUpdate(ride, passengerView(ride));
  // Le chauffeur reçoit sa propre vue (gains, passager)
  const room = driverRoom(ride);
  if (room) {
    const settings = await getRideSettings(ride.countryId);
    emit(room, 'ride:updated', driverView(ride, settings.commissionPercent));
  }
}

// ------------------------------------------------------------
// Estimation du prix (avant commande)
// ------------------------------------------------------------

// Chauffeurs libres à proximité et temps d'approche du plus proche
async function nearbyDrivers(country, vehicleType, pickup, settings, speedKmh) {
  const staleBefore = new Date(Date.now() - settings.locationStaleSec * 1000);
  const rows = await prisma.driverPresence.findMany({
    where: {
      countryId: country.id, online: true, currentRideId: null, vehicleType,
      locationUpdatedAt: { gte: staleBefore }, lat: { not: null }, lng: { not: null },
    },
    select: { lat: true, lng: true },
    take: 500,
  });
  const distances = rows
    .map((r) => haversineKm(pickup.lat, pickup.lng, r.lat, r.lng))
    .filter((d) => d <= settings.maxSearchRadiusKm)
    .sort((a, b) => a - b);
  return {
    count: distances.length,
    etaMin: distances.length ? Math.max(1, Math.round(((distances[0] * 1.3) / speedKmh) * 60)) : null,
    // Positions approximatives (arrondies) pour afficher les voitures sur la carte
    positions: rows.slice(0, 15).map((r) => ({ lat: Math.round(r.lat * 1000) / 1000, lng: Math.round(r.lng * 1000) / 1000 })),
  };
}

async function buildEstimate({ country, userId, pickup, dropoff, promoCode, vehicleTypes }) {
  const city = nearestCity(country, pickup);
  const speed = countryService.averageSpeedKmh(country, city?.name);
  const route = await routeEstimate(pickup, dropoff, speed);
  const settings = await getRideSettings(country.id);
  const types = (vehicleTypes && vehicleTypes.length ? vehicleTypes : RIDE_VEHICLE_TYPES).filter((t) => RIDE_VEHICLE_TYPES.includes(t));

  let promoInfo = null;
  const options = [];
  for (const vehicleType of types) {
    const fare = await resolveFare(country, vehicleType, city?.id);
    const surgeX100 = await computeSurgeX100(fare, country, pickup, settings);
    const breakdown = computeBreakdown(fare, route.distanceKm, route.durationMin, surgeX100);
    let discount = 0;
    let promoId = null;
    if (promoCode) {
      const result = await evaluatePromo({ code: promoCode, userId, country, subtotal: breakdown.subtotal });
      if (!promoInfo || result.valid) promoInfo = { valid: result.valid, code: String(promoCode).toUpperCase(), message: result.message };
      if (result.valid) {
        discount = result.discount;
        promoId = result.promo.id;
      }
    }
    const total = Math.max(0, roundTo(breakdown.subtotal - discount, fare.roundingUnit));
    discount = breakdown.subtotal - total; // réduction effective après arrondi
    const drivers = await nearbyDrivers(country, vehicleType, pickup, settings, speed);
    const quote = {
      c: country.id, t: vehicleType, p: [pickup.lat, pickup.lng], d: [dropoff.lat, dropoff.lng],
      km: route.distanceKm, min: route.durationMin, city: city?.name || null,
      b: breakdown, disc: discount, total, promo: promoId, cur: country.currency,
    };
    options.push({
      vehicleType,
      currency: country.currency,
      ...breakdown,
      discount,
      total,
      cancellationFee: fare.cancellationFee,
      freeCancellationMinutes: fare.freeCancellationMinutes,
      driversNearby: drivers.count,
      pickupEtaMin: drivers.etaMin,
      driverPositions: drivers.positions,
      quoteToken: signQuote(quote),
    });
  }
  return {
    countryId: country.id,
    currency: country.currency,
    currencyDecimals: country.currencyDecimals,
    cityName: city?.name || null,
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    routeSource: route.source,
    routePath: route.path || null,
    promo: promoInfo,
    options,
  };
}

function parsePoints(body) {
  const { pickup, dropoff } = body || {};
  if (!isValidPoint(pickup) || !isValidPoint(dropoff)) throw httpError(400, 'Points de départ et d’arrivée requis (lat, lng)');
  return { pickup: toPoint(pickup), dropoff: toPoint(dropoff) };
}

async function assertRidesOpen(country) {
  if (!country || !country.active) throw httpError(400, 'Pays non disponible');
  const settings = await getRideSettings(country.id);
  if (!settings.enabled) throw httpError(400, "Les courses à la demande ne sont pas encore ouvertes dans ce pays");
  return settings;
}

// GET /api/rides/options — types de véhicules, réglages (pays en contexte)
async function getOptions(req, res, next) {
  try {
    const settings = await getRideSettings(req.countryId);
    res.json({
      countryId: req.countryId,
      enabled: settings.enabled && !!req.country?.active,
      vehicleTypes: RIDE_VEHICLE_TYPES,
      paymentMethods: ['CASH_ON_BOARD'],
      emergencyNumber: settings.emergencyNumber,
      offerTimeoutSec: settings.offerTimeoutSec,
    });
  } catch (err) { next(err); }
}

// POST /api/rides/estimate  { pickup:{lat,lng,name}, dropoff:{...}, promoCode?, vehicleType? }
async function estimate(req, res, next) {
  try {
    await assertRidesOpen(req.country);
    const { pickup, dropoff } = parsePoints(req.body);
    const result = await buildEstimate({
      country: req.country,
      userId: req.auth?.role === 'USER' ? req.auth.id : null,
      pickup, dropoff,
      promoCode: req.body.promoCode,
      vehicleTypes: req.body.vehicleType ? [req.body.vehicleType] : null,
    });
    res.json(result);
  } catch (err) { next(err); }
}

// ------------------------------------------------------------
// Passager
// ------------------------------------------------------------

// Détails de la demande : passagers, besoins particuliers, heure, chauffeur choisi
function parseRideDetails(body) {
  const passengers = Math.min(8, Math.max(1, parseInt(body.passengers, 10) || 1));
  const n = body.needs || {};
  const needs = {};
  if (n.elles) needs.elles = true; // Raha Elles : chauffeuses du programme Elles uniquement
  if (n.accessibility) needs.accessibility = true;
  if (n.wheelchair) needs.wheelchair = true;
  if (n.pet && (n.pet === true || n.pet.type)) {
    needs.pet = { type: String(n.pet.type || 'animal').slice(0, 40), size: ['small', 'medium', 'large'].includes(n.pet.size) ? n.pet.size : 'small' };
  }
  const luggage = parseInt(n.luggage, 10);
  if (luggage > 0) needs.luggage = Math.min(luggage, 10);
  if (n.note) needs.note = String(n.note).slice(0, 300);

  let scheduledAt = null;
  if (body.scheduledAt) {
    const d = new Date(body.scheduledAt);
    if (Number.isNaN(d.getTime())) throw httpError(400, 'Date ou heure invalide');
    const minutes = (d.getTime() - Date.now()) / 60000;
    if (minutes > 10) {
      if (minutes > 7 * 24 * 60) throw httpError(400, 'Vous pouvez réserver au maximum 7 jours à l’avance');
      scheduledAt = d;
    }
  }
  const driverKey = /^[IA]:[0-9a-f-]{36}$/i.test(String(body.driverKey || '')) ? String(body.driverKey) : null;
  return { passengers, needs: Object.keys(needs).length ? needs : null, scheduledAt, driverKey };
}

// POST /api/rides/proposals { pickup, dropoff, passengers? } — chauffeurs proches avec leur prix
async function proposals(req, res, next) {
  try {
    const country = req.country;
    const settings = await assertRidesOpen(country);
    const { pickup, dropoff } = parsePoints(req.body);
    const passengers = Math.min(8, Math.max(1, parseInt(req.body.passengers, 10) || 1));
    const elles = !!req.body.elles;
    const estimateResult = await buildEstimate({
      country, userId: req.auth?.role === 'USER' ? req.auth.id : null, pickup, dropoff, promoCode: null, vehicleTypes: null,
    });
    const byType = new Map(estimateResult.options.map((o) => [o.vehicleType, o]));
    const speed = countryService.averageSpeedKmh(country, estimateResult.cityName);

    const staleBefore = new Date(Date.now() - settings.locationStaleSec * 1000);
    const presences = await prisma.driverPresence.findMany({
      where: {
        countryId: country.id, online: true, currentRideId: null,
        locationUpdatedAt: { gte: staleBefore }, lat: { not: null }, lng: { not: null },
      },
      take: 1000,
    });
    const nearest = presences
      .map((p) => ({ p, distanceKm: haversineKm(pickup.lat, pickup.lng, p.lat, p.lng) }))
      .filter((x) => x.distanceKm <= settings.maxSearchRadiusKm && byType.has(x.p.vehicleType))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 30);

    const indIds = nearest.map((x) => x.p.independentDriverId).filter(Boolean);
    const agIds = nearest.map((x) => x.p.driverId).filter(Boolean);
    const vehIds = nearest.map((x) => x.p.vehicleId).filter(Boolean);
    const [inds, ags, vehicles] = await Promise.all([
      indIds.length ? prisma.independentDriver.findMany({ where: { id: { in: indIds }, status: 'APPROVED', ...(elles ? { OR: [{ isDemo: true }, { application: { program: 'ELLES' } }] } : {}) } }) : [],
      agIds.length && !elles ? prisma.driver.findMany({ where: { id: { in: agIds }, active: true } }) : [],
      vehIds.length ? prisma.vehicle.findMany({ where: { id: { in: vehIds } } }) : [],
    ]);
    const indMap = new Map(inds.map((d) => [d.id, d]));
    const agMap = new Map(ags.map((d) => [d.id, d]));
    const vehMap = new Map(vehicles.map((v) => [v.id, v]));

    const drivers = [];
    for (const { p, distanceKm } of nearest) {
      const v = vehMap.get(p.vehicleId);
      if (!v || (v.seatCapacity && passengers > v.seatCapacity - 1)) continue;
      const ind = p.independentDriverId ? indMap.get(p.independentDriverId) : null;
      const ag = p.driverId ? agMap.get(p.driverId) : null;
      if (!ind && !ag) continue;
      const opt = byType.get(p.vehicleType);
      drivers.push({
        key: ind ? `I:${ind.id}` : `A:${ag.id}`,
        name: ind ? `${ind.firstName} ${(ind.lastName || '').slice(0, 1)}.`.trim() : String(ag.name).split(' ')[0],
        photoUrl: ind ? ind.photoUrl : ag.photoUrl,
        rating: Math.round(((ind ? ind.ratingAvg : ag.rating) ?? 5) * 10) / 10,
        ratingCount: (ind ? ind.ratingCount : ag.ratingCount) ?? 0,
        vehicle: { type: v.type, brand: v.brand, model: v.model, plateNumber: v.plateNumber, seatCapacity: v.seatCapacity, color: v.description || null },
        distanceKm: Math.round(distanceKm * 10) / 10,
        etaMin: Math.max(1, Math.round(((distanceKm * 1.3) / speed) * 60)),
        total: opt.total,
        subtotal: opt.subtotal,
        surgeX100: opt.surgeX100,
        currency: opt.currency,
        quoteToken: opt.quoteToken,
        position: { lat: p.lat, lng: p.lng, heading: p.heading ?? null },
      });
      if (drivers.length >= 15) break;
    }

    res.json({
      countryId: country.id,
      currency: estimateResult.currency,
      currencyDecimals: estimateResult.currencyDecimals,
      cityName: estimateResult.cityName,
      distanceKm: estimateResult.distanceKm,
      durationMin: estimateResult.durationMin,
      routePath: estimateResult.routePath,
      options: estimateResult.options.map((o) => ({
        vehicleType: o.vehicleType, total: o.total, baseFare: o.baseFare, distanceFare: o.distanceFare, timeFare: o.timeFare,
        bookingFee: o.bookingFee, surgeX100: o.surgeX100, subtotal: o.subtotal, quoteToken: o.quoteToken,
      })),
      drivers,
    });
  } catch (err) { next(err); }
}

// POST /api/rides  { pickup, dropoff, vehicleType, quoteToken?, promoCode?, pickupNote?, paymentMethod? }
async function requestRide(req, res, next) {
  try {
    const userId = req.auth.id;
    const country = req.country;
    await assertRidesOpen(country);
    const { pickup, dropoff } = parsePoints(req.body);
    const vehicleType = req.body.vehicleType;
    if (!RIDE_VEHICLE_TYPES.includes(vehicleType)) throw httpError(400, 'Type de véhicule invalide');
    const details = parseRideDetails(req.body);
    const paymentMethod = req.body.paymentMethod || 'CASH_ON_BOARD';
    // Le paiement mobile money des courses sera branché sur les fournisseurs
    // par pays (services/payment) ; en attendant, paiement à bord uniquement.
    if (paymentMethod !== 'CASH_ON_BOARD') throw httpError(400, 'Seul le paiement à bord (espèces) est disponible pour les courses pour le moment');

    const active = await prisma.ride.findFirst({ where: { userId, status: { in: ACTIVE_STATUSES } } });
    if (active) return res.status(409).json({ message: 'Vous avez déjà une course en cours', rideId: active.id });

    // Prix garanti si le devis est encore valable et correspond à la demande
    let q = req.body.quoteToken ? verifyQuote(req.body.quoteToken) : null;
    const near = (a, b) => haversineKm(a[0], a[1], b.lat, b.lng) < 0.1;
    if (q && (q.c !== country.id || q.t !== vehicleType || !near(q.p, pickup) || !near(q.d, dropoff))) q = null;
    if (q && q.promo) {
      // Le code promo est revérifié (il a pu être épuisé entre-temps)
      const promo = await prisma.promoCode.findUnique({ where: { id: q.promo } });
      const check = promo ? await evaluatePromo({ code: promo.code, userId, country, subtotal: q.b.subtotal }) : { valid: false };
      if (!check.valid) q = null;
    }
    if (!q) {
      const fresh = await buildEstimate({ country, userId, pickup, dropoff, promoCode: req.body.promoCode, vehicleTypes: [vehicleType] });
      const opt = fresh.options[0];
      q = verifyQuote(opt.quoteToken);
    }

    const ride = await prisma.ride.create({
      data: {
        reference: await nextRideReference(),
        userId,
        countryId: country.id,
        cityName: q.city,
        vehicleType,
        pickupName: pickup.name,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        pickupNote: req.body.pickupNote ? String(req.body.pickupNote).slice(0, 300) : null,
        dropoffName: dropoff.name,
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        distanceKm: q.km,
        durationMin: q.min,
        currency: q.cur,
        baseFare: q.b.baseFare,
        distanceFare: q.b.distanceFare,
        timeFare: q.b.timeFare,
        bookingFee: q.b.bookingFee,
        surgeX100: q.b.surgeX100,
        subtotal: q.b.subtotal,
        discount: q.disc,
        totalPrice: q.total,
        promoCodeId: q.promo || null,
        paymentMethod,
        passengers: details.passengers,
        needs: details.needs,
        scheduledAt: details.scheduledAt,
        preferredDriverKey: details.driverKey,
        pickupPin: String(crypto.randomInt(0, 10000)).padStart(4, '0'),
        shareToken: crypto.randomBytes(16).toString('hex'),
      },
      include: RIDE_INCLUDE,
    });

    // Recherche du chauffeur le plus proche (immédiate, puis par le balayage)
    dispatchNext(ride.id).catch((err) => console.error('[dispatch]', err.message));
    notifyUser(getIo(), {
      userId: ride.userId,
      title: ride.scheduledAt ? 'Course réservée' : 'Course demandée',
      body: ride.scheduledAt
        ? 'Votre course est réservée. Nous chercherons un chauffeur avant l\'heure prévue.'
        : 'Votre demande est envoyée. Nous attendons la réponse du chauffeur.',
    }).catch(() => {});
    res.status(201).json(passengerView(ride));
  } catch (err) { next(err); }
}

// GET /api/rides/active — course en cours du passager ou du chauffeur
async function getActiveRide(req, res, next) {
  try {
    let where;
    if (req.auth.role === 'USER') where = { userId: req.auth.id, status: { in: ACTIVE_STATUSES } };
    else {
      const ident = driverIdentity(req.auth);
      where = { ...(ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId }), status: { in: DRIVER_ACTIVE_STATUSES } };
    }
    const ride = await prisma.ride.findFirst({ where, include: RIDE_INCLUDE, orderBy: { requestedAt: 'desc' } });
    res.json(ride ? await viewFor(req.auth, ride) : null);
  } catch (err) { next(err); }
}

// GET /api/rides/mine — historique du passager
async function listMyRides(req, res, next) {
  try {
    const rides = await prisma.ride.findMany({
      where: { userId: req.auth.id },
      include: RIDE_INCLUDE,
      orderBy: { requestedAt: 'desc' },
      take: 100,
    });
    res.json(rides.map(passengerView));
  } catch (err) { next(err); }
}

// GET /api/rides/:id
async function getRide(req, res, next) {
  try {
    const ride = await loadRide(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Course introuvable' });
    if (req.auth.role === 'USER' && ride.userId !== req.auth.id) return res.status(404).json({ message: 'Course introuvable' });
    if (req.auth.role !== 'USER' && !isRideDriver(req.auth, ride)) return res.status(404).json({ message: 'Course introuvable' });
    res.json(await viewFor(req.auth, ride));
  } catch (err) { next(err); }
}

// GET /api/rides/:id/locations — trajet parcouru (pour tracer la ligne sur la carte)
async function getRideLocations(req, res, next) {
  try {
    const ride = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!ride || (req.auth.role === 'USER' ? ride.userId !== req.auth.id : !isRideDriver(req.auth, ride))) {
      return res.status(404).json({ message: 'Course introuvable' });
    }
    const points = await prisma.rideLocation.findMany({
      where: { rideId: ride.id },
      orderBy: { createdAt: 'asc' },
      select: { lat: true, lng: true, heading: true, createdAt: true },
      take: 2000,
    });
    res.json(points);
  } catch (err) { next(err); }
}

// POST /api/rides/:id/cancel — annulation par le passager
async function cancelRide(req, res, next) {
  try {
    const result = await withRideLock(req.params.id, async () => {
      const ride = await prisma.ride.findUnique({ where: { id: req.params.id } });
      if (!ride || ride.userId !== req.auth.id) throw httpError(404, 'Course introuvable');
      if (!['SEARCHING', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED'].includes(ride.status)) {
        throw httpError(409, 'Cette course ne peut plus être annulée');
      }
      // Frais d'annulation si le chauffeur a accepté depuis plus de N minutes
      let cancellationFee = null;
      if (ride.acceptedAt) {
        const country = await countryService.getCountry(ride.countryId);
        const city = country ? nearestCity(country, { lat: ride.pickupLat, lng: ride.pickupLng }) : null;
        const fare = await resolveFare(country, ride.vehicleType, city?.id);
        const minutes = (Date.now() - ride.acceptedAt.getTime()) / 60000;
        if (minutes > fare.freeCancellationMinutes && fare.cancellationFee > 0) cancellationFee = fare.cancellationFee;
      }
      const updated = await prisma.ride.updateMany({
        where: { id: ride.id, status: ride.status },
        data: {
          status: 'CANCELLED', cancelledBy: 'PASSENGER', cancelledAt: new Date(),
          cancelReason: req.body?.reason ? String(req.body.reason).slice(0, 300) : null, cancellationFee,
        },
      });
      if (!updated.count) throw httpError(409, 'La course a changé d’état, réessayez');
      await closePendingOffers(ride.id, 'CANCELLED');
      if (ride.independentDriverId || ride.driverId) {
        await prisma.driverPresence.updateMany({ where: { currentRideId: ride.id }, data: { currentRideId: null } });
        const io = getIo();
        const body = `Le passager a annulé la course ${ride.reference}.`;
        if (ride.independentDriverId) await notifyIndependentDriver(io, { independentDriverId: ride.independentDriverId, title: 'Course annulée', body });
        if (ride.driverId) await notifyDriver(io, { driverId: ride.driverId, title: 'Course annulée', body });
      }
      presence.forgetRide(ride.id);
      return loadRide(ride.id);
    });
    await broadcast(result);
    res.json(passengerView(result));
  } catch (err) { next(err); }
}

// POST /api/rides/:id/rate { rating 1-5, comment?, tags? } — passager ou chauffeur
async function rateRide(req, res, next) {
  try {
    const rating = Number(req.body?.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, 'Note entre 1 et 5 attendue');
    const ride = await prisma.ride.findUnique({ where: { id: req.params.id } });
    const isPassenger = req.auth.role === 'USER';
    if (!ride || (isPassenger ? ride.userId !== req.auth.id : !isRideDriver(req.auth, ride))) throw httpError(404, 'Course introuvable');
    if (ride.status !== 'COMPLETED') throw httpError(409, 'Seule une course terminée peut être notée');
    if (Date.now() - ride.completedAt.getTime() > 7 * 24 * 3600 * 1000) throw httpError(409, 'Délai de notation dépassé (7 jours)');
    const author = isPassenger ? 'PASSENGER' : 'DRIVER';
    const comment = req.body.comment ? String(req.body.comment).slice(0, 500) : null;
    const tags = Array.isArray(req.body.tags) ? req.body.tags.slice(0, 8).map((t) => String(t).slice(0, 40)) : [];

    await prisma.$transaction(async (tx) => {
      await tx.rideRating.create({ data: { rideId: ride.id, author, rating, comment, tags } });
      // Moyenne glissante de la personne notée
      if (isPassenger && ride.independentDriverId) {
        const d = await tx.independentDriver.findUnique({ where: { id: ride.independentDriverId } });
        const count = d.ratingCount + 1;
        await tx.independentDriver.update({ where: { id: d.id }, data: { ratingCount: count, ratingAvg: (d.ratingAvg * d.ratingCount + rating) / count } });
      } else if (isPassenger && ride.driverId) {
        const d = await tx.driver.findUnique({ where: { id: ride.driverId } });
        const count = d.ratingCount + 1;
        await tx.driver.update({ where: { id: d.id }, data: { ratingCount: count, rating: (d.rating * d.ratingCount + rating) / count } });
      } else if (!isPassenger) {
        const u = await tx.user.findUnique({ where: { id: ride.userId } });
        const count = u.ratingCount + 1;
        await tx.user.update({ where: { id: u.id }, data: { ratingCount: count, ratingAvg: (u.ratingAvg * u.ratingCount + rating) / count } });
      }
    });
    const full = await loadRide(ride.id);
    res.json(await viewFor(req.auth, full));
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'Vous avez déjà noté cette course' });
    next(err);
  }
}

// Reçu d'une course terminée (ou annulée avec frais)
function buildReceipt(ride, country) {
  const fmt = (amount) => money(amount, ride, country);
  const driver = passengerView(ride).driver;
  const tz = { timezone: country?.timezone || 'UTC', locale: country?.defaultLocale || 'fr' };
  const paid = ride.status === 'COMPLETED' ? ride.finalPrice ?? ride.totalPrice : ride.cancellationFee || 0;
  const lines = [];
  if (ride.status === 'COMPLETED') {
    lines.push({ key: 'BASE', label: 'Prise en charge', amount: ride.baseFare });
    lines.push({ key: 'DISTANCE', label: `Distance (${ride.distanceKm} km)`, amount: ride.distanceFare });
    lines.push({ key: 'TIME', label: `Durée (${ride.durationMin} min)`, amount: ride.timeFare });
    if (ride.surgeX100 > 100) lines.push({ key: 'SURGE', label: `Majoration forte demande (x${(ride.surgeX100 / 100).toFixed(1)})`, amount: null });
    if (ride.bookingFee) lines.push({ key: 'FEE', label: 'Frais de service', amount: ride.bookingFee });
    lines.push({ key: 'SUBTOTAL', label: 'Sous-total', amount: ride.subtotal });
    if (ride.discount) lines.push({ key: 'DISCOUNT', label: `Code promo ${ride.promoCode?.code || ''}`.trim(), amount: -ride.discount });
  } else if (ride.cancellationFee) {
    lines.push({ key: 'CANCEL', label: "Frais d'annulation", amount: ride.cancellationFee });
  }
  const receipt = {
    reference: ride.reference,
    status: ride.status,
    country: country ? { id: country.id, name: country.name } : null,
    issuedAt: new Date(),
    date: ride.completedAt || ride.cancelledAt || ride.requestedAt,
    dateLabel: formatDateTime(ride.completedAt || ride.cancelledAt || ride.requestedAt, tz),
    from: ride.pickupName || `${ride.pickupLat.toFixed(5)}, ${ride.pickupLng.toFixed(5)}`,
    to: ride.dropoffName || `${ride.dropoffLat.toFixed(5)}, ${ride.dropoffLng.toFixed(5)}`,
    distanceKm: ride.actualDistanceKm ?? ride.distanceKm,
    durationMin: ride.startedAt && ride.completedAt ? Math.max(1, Math.round((ride.completedAt - ride.startedAt) / 60000)) : ride.durationMin,
    driver: driver ? { name: driver.name, professionalCode: driver.professionalCode, agencyName: driver.agencyName } : null,
    vehicle: ride.vehicle ? { label: `${ride.vehicle.brand} ${ride.vehicle.model}`, plateNumber: ride.vehicle.plateNumber } : null,
    currency: ride.currency,
    lines: lines.map((l) => ({ ...l, formatted: l.amount == null ? '' : fmt(l.amount) })),
    total: paid,
    totalFormatted: fmt(paid),
    paymentMethod: ride.paymentMethod,
    paymentStatus: ride.paymentStatus,
  };
  receipt.text = [
    `Raha — Reçu ${receipt.reference}`,
    receipt.dateLabel,
    `${receipt.from} → ${receipt.to}`,
    receipt.driver ? `Chauffeur : ${receipt.driver.name}${receipt.vehicle ? ` (${receipt.vehicle.label}, ${receipt.vehicle.plateNumber})` : ''}` : null,
    ...receipt.lines.map((l) => `${l.label}${l.formatted ? ` : ${l.formatted}` : ''}`),
    `TOTAL : ${receipt.totalFormatted}`,
    `Paiement : ${ride.paymentMethod === 'CASH_ON_BOARD' ? 'espèces' : 'mobile money'}`,
  ].filter(Boolean).join('\n');
  return receipt;
}

// GET /api/rides/:id/receipt
async function getReceipt(req, res, next) {
  try {
    const ride = await loadRide(req.params.id);
    if (!ride || (req.auth.role === 'USER' ? ride.userId !== req.auth.id : !isRideDriver(req.auth, ride))) {
      return res.status(404).json({ message: 'Course introuvable' });
    }
    if (ride.status !== 'COMPLETED' && !ride.cancellationFee) return res.status(409).json({ message: "Pas de reçu pour cette course" });
    const country = await countryService.getCountry(ride.countryId);
    res.json(buildReceipt(ride, country));
  } catch (err) { next(err); }
}

// ------------------------------------------------------------
// Partage du trajet (public, sans compte)
// ------------------------------------------------------------

// GET /api/rides/shared/:token — infos minimales + dernière position
async function getSharedRide(req, res, next) {
  try {
    const ride = await prisma.ride.findUnique({ where: { shareToken: String(req.params.token) }, include: RIDE_INCLUDE });
    if (!ride) return res.status(404).json({ message: 'Lien de partage invalide' });
    // Le lien cesse de montrer la position 1 h après la fin de la course
    const endedAt = ride.completedAt || ride.cancelledAt;
    const expired = endedAt && Date.now() - endedAt.getTime() > 3600 * 1000;
    const last = expired ? null : await prisma.rideLocation.findFirst({ where: { rideId: ride.id }, orderBy: { createdAt: 'desc' } });
    const driver = passengerView(ride).driver;
    res.json({
      reference: ride.reference,
      status: ride.status,
      passengerFirstName: ride.user?.firstName || null,
      pickup: { name: ride.pickupName, lat: ride.pickupLat, lng: ride.pickupLng },
      dropoff: { name: ride.dropoffName, lat: ride.dropoffLat, lng: ride.dropoffLng },
      driver: driver ? { name: driver.name, rating: driver.rating, photoUrl: driver.photoUrl } : null,
      vehicle: ride.vehicle ? { brand: ride.vehicle.brand, model: ride.vehicle.model, plateNumber: ride.vehicle.plateNumber } : null,
      lastLocation: last ? { lat: last.lat, lng: last.lng, at: last.createdAt } : null,
      startedAt: ride.startedAt,
      completedAt: ride.completedAt,
      expired: !!expired,
    });
  } catch (err) { next(err); }
}

// ------------------------------------------------------------
// Chauffeur
// ------------------------------------------------------------

// GET /api/rides/driver/state — en ligne ?, véhicules, offre en attente, course en cours
async function getDriverState(req, res, next) {
  try {
    const ctx = await presence.loadDriverContext(req.auth);
    const p = await presence.getPresence(req.auth);
    const ident = driverIdentity(req.auth);
    const identWhere = ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId };
    const [offer, current, settings] = await Promise.all([
      prisma.rideOffer.findFirst({
        where: { ...identWhere, status: 'PENDING', expiresAt: { gt: new Date() } },
        include: { ride: { include: { user: { select: { ratingAvg: true } } } } },
      }),
      p?.currentRideId ? loadRide(p.currentRideId) : null,
      getRideSettings(ctx.countryId),
    ]);
    let pendingOffer = null;
    if (offer) {
      const gross = offer.ride.totalPrice + (offer.ride.discount || 0);
      pendingOffer = {
        offerId: offer.id,
        expiresAt: offer.expiresAt,
        timeoutSec: settings.offerTimeoutSec,
        ride: {
          id: offer.ride.id, reference: offer.ride.reference, vehicleType: offer.ride.vehicleType,
          pickup: { name: offer.ride.pickupName, lat: offer.ride.pickupLat, lng: offer.ride.pickupLng, note: offer.ride.pickupNote },
          dropoff: { name: offer.ride.dropoffName, lat: offer.ride.dropoffLat, lng: offer.ride.dropoffLng },
          distanceKm: offer.ride.distanceKm, durationMin: offer.ride.durationMin, currency: offer.ride.currency,
          total: offer.ride.totalPrice, surgeX100: offer.ride.surgeX100, paymentMethod: offer.ride.paymentMethod,
          earningsNet: gross - Math.round((gross * settings.commissionPercent) / 100),
          pickupDistanceKm: Math.round(offer.distanceKm * 10) / 10,
          passengerRating: Math.round((offer.ride.user?.ratingAvg ?? 5) * 10) / 10,
        },
      };
    }
    res.json({
      online: !!p?.online,
      vehicleId: p?.vehicleId || null,
      vehicles: ctx.vehicles.map((v) => ({ id: v.id, type: v.type, brand: v.brand, model: v.model, plateNumber: v.plateNumber })),
      currentRide: current ? driverView(current, settings.commissionPercent) : null,
      pendingOffer,
      emergencyNumber: settings.emergencyNumber,
    });
  } catch (err) { next(err); }
}

// POST /api/rides/driver/online { vehicleId?, lat?, lng? }
async function driverOnline(req, res, next) {
  try {
    const p = await presence.goOnline(req.auth, req.body || {});
    res.json({ online: p.online, vehicleId: p.vehicleId, vehicleType: p.vehicleType });
  } catch (err) { next(err); }
}

// POST /api/rides/driver/offline
async function driverOffline(req, res, next) {
  try {
    await presence.goOffline(req.auth);
    // Une offre en attente est refusée d'office
    const ident = driverIdentity(req.auth);
    const pending = await prisma.rideOffer.findMany({
      where: { ...(ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId }), status: 'PENDING' },
    });
    for (const o of pending) {
      await prisma.rideOffer.updateMany({ where: { id: o.id, status: 'PENDING' }, data: { status: 'DECLINED', respondedAt: new Date() } });
      dispatchNext(o.rideId).catch(() => {});
    }
    res.json({ online: false });
  } catch (err) { next(err); }
}

// POST /api/rides/driver/location { lat, lng, heading?, speedKmh? } — repli REST du socket
async function driverLocation(req, res, next) {
  try {
    await presence.updateLocation(req.auth, req.body || {});
    res.status(204).send();
  } catch (err) { next(err); }
}

async function findMyOffer(req) {
  const offer = await prisma.rideOffer.findUnique({ where: { id: req.params.offerId } });
  const ident = driverIdentity(req.auth);
  const mine = offer && ((ident.independentDriverId && offer.independentDriverId === ident.independentDriverId)
    || (ident.driverId && offer.driverId === ident.driverId));
  if (!mine) throw httpError(404, 'Offre introuvable');
  return { offer, ident };
}

// POST /api/rides/offers/:offerId/accept
async function acceptOffer(req, res, next) {
  try {
    const { offer, ident } = await findMyOffer(req);
    const ride = await withRideLock(offer.rideId, async () => {
      const now = new Date();
      if (offer.status !== 'PENDING' || offer.expiresAt.getTime() < now.getTime() - 1000) {
        throw httpError(409, "Cette course n'est plus disponible");
      }
      await prisma.$transaction(async (tx) => {
        const o = await tx.rideOffer.updateMany({ where: { id: offer.id, status: 'PENDING' }, data: { status: 'ACCEPTED', respondedAt: now } });
        if (o.count !== 1) throw httpError(409, "Cette course n'est plus disponible");
        const r = await tx.ride.updateMany({
          where: { id: offer.rideId, status: 'SEARCHING' },
          data: {
            status: 'DRIVER_ASSIGNED', acceptedAt: now, vehicleId: offer.vehicleId,
            independentDriverId: ident.independentDriverId, driverId: ident.driverId,
          },
        });
        if (r.count !== 1) throw httpError(409, "Cette course n'est plus disponible");
        await tx.driverPresence.update({
          where: ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId },
          data: { currentRideId: offer.rideId },
        });
      });
      await closePendingOffers(offer.rideId, 'CANCELLED', offer.id);
      return loadRide(offer.rideId);
    });
    await broadcast(ride);
    const driverName = passengerView(ride).driver?.name || 'Votre chauffeur';
    await notifyUser(getIo(), {
      userId: ride.userId,
      title: 'Chauffeur trouvé',
      body: `${driverName} arrive${ride.vehicle ? ` (${ride.vehicle.brand} ${ride.vehicle.model}, ${ride.vehicle.plateNumber})` : ''}.`,
    });
    const settings = await getRideSettings(ride.countryId);
    res.json(driverView(ride, settings.commissionPercent));
  } catch (err) { next(err); }
}

// POST /api/rides/offers/:offerId/decline
async function declineOffer(req, res, next) {
  try {
    const { offer } = await findMyOffer(req);
    await prisma.rideOffer.updateMany({ where: { id: offer.id, status: 'PENDING' }, data: { status: 'DECLINED', respondedAt: new Date() } });
    dispatchNext(offer.rideId).catch((err) => console.error('[dispatch]', err.message));
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// Transition d'état par le chauffeur attribué
async function driverTransition(req, from, buildData) {
  const ride = await withRideLock(req.params.id, async () => {
    const current = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!current || !isRideDriver(req.auth, current)) throw httpError(404, 'Course introuvable');
    if (!from.includes(current.status)) throw httpError(409, 'Action impossible dans l’état actuel de la course');
    const data = await buildData(current);
    const updated = await prisma.ride.updateMany({ where: { id: current.id, status: current.status }, data });
    if (!updated.count) throw httpError(409, 'La course a changé d’état, réessayez');
    return loadRide(current.id);
  });
  await broadcast(ride);
  return ride;
}

// POST /api/rides/:id/arrived
async function driverArrived(req, res, next) {
  try {
    const ride = await driverTransition(req, ['DRIVER_ASSIGNED'], async () => ({ status: 'DRIVER_ARRIVED', arrivedAt: new Date() }));
    await notifyUser(getIo(), { userId: ride.userId, title: 'Votre chauffeur est arrivé', body: `Code de prise en charge : ${ride.pickupPin}` });
    const settings = await getRideSettings(ride.countryId);
    res.json(driverView(ride, settings.commissionPercent));
  } catch (err) { next(err); }
}

// POST /api/rides/:id/start { pin } — le passager donne son code au chauffeur
async function startRide(req, res, next) {
  try {
    const ride = await driverTransition(req, ['DRIVER_ASSIGNED', 'DRIVER_ARRIVED'], async (current) => {
      if (String(req.body?.pin || '') !== current.pickupPin) throw httpError(400, 'Code de prise en charge incorrect');
      return { status: 'IN_PROGRESS', startedAt: new Date(), arrivedAt: current.arrivedAt || new Date() };
    });
    const settings = await getRideSettings(ride.countryId);
    res.json(driverView(ride, settings.commissionPercent));
  } catch (err) { next(err); }
}

// POST /api/rides/:id/complete { cashCollected? }
async function completeRide(req, res, next) {
  try {
    const ride = await withRideLock(req.params.id, async () => {
      const current = await prisma.ride.findUnique({ where: { id: req.params.id } });
      if (!current || !isRideDriver(req.auth, current)) throw httpError(404, 'Course introuvable');
      if (current.status !== 'IN_PROGRESS') throw httpError(409, 'La course doit être démarrée pour être terminée');
      const points = await prisma.rideLocation.findMany({
        where: { rideId: current.id, createdAt: { gte: current.startedAt || current.requestedAt } },
        orderBy: { createdAt: 'asc' },
        select: { lat: true, lng: true },
      });
      const actualDistanceKm = points.length > 1 ? pathLengthKm(points) : null;
      const cash = current.paymentMethod === 'CASH_ON_BOARD' && req.body?.cashCollected !== false;
      await prisma.$transaction(async (tx) => {
        const r = await tx.ride.updateMany({
          where: { id: current.id, status: 'IN_PROGRESS' },
          data: {
            status: 'COMPLETED', completedAt: new Date(), finalPrice: current.totalPrice, actualDistanceKm,
            paymentStatus: cash ? 'PAID' : current.paymentStatus,
          },
        });
        if (r.count !== 1) throw httpError(409, 'La course a changé d’état, réessayez');
        await redeemPromo(tx, current);
        await tx.driverPresence.updateMany({ where: { currentRideId: current.id }, data: { currentRideId: null } });
      });
      presence.forgetRide(current.id);
      return loadRide(current.id);
    });
    await broadcast(ride);
    const country = await countryService.getCountry(ride.countryId);
    await notifyUser(getIo(), {
      userId: ride.userId,
      title: 'Course terminée',
      body: `Merci d'avoir voyagé avec Raha ! Total : ${money(ride.finalPrice, ride, country)}. Pensez à noter votre chauffeur.`,
    });
    const settings = await getRideSettings(ride.countryId);
    res.json(driverView(ride, settings.commissionPercent));
  } catch (err) { next(err); }
}

// POST /api/rides/:id/driver-cancel { reason } — le chauffeur se désiste :
// la course repart en recherche (sans lui) au lieu d'être annulée.
async function driverCancel(req, res, next) {
  try {
    const ride = await withRideLock(req.params.id, async () => {
      const current = await prisma.ride.findUnique({ where: { id: req.params.id } });
      if (!current || !isRideDriver(req.auth, current)) throw httpError(404, 'Course introuvable');
      if (!['DRIVER_ASSIGNED', 'DRIVER_ARRIVED'].includes(current.status)) throw httpError(409, 'Une course démarrée ne peut pas être annulée');
      const updated = await prisma.ride.updateMany({
        where: { id: current.id, status: current.status },
        data: {
          status: 'SEARCHING', acceptedAt: null, arrivedAt: null, independentDriverId: null, driverId: null, vehicleId: null,
          // La recherche repart de zéro pour le délai, sans re-solliciter les mêmes chauffeurs
          requestedAt: new Date(), offersCount: 0,
        },
      });
      if (!updated.count) throw httpError(409, 'La course a changé d’état, réessayez');
      await prisma.driverPresence.updateMany({ where: { currentRideId: current.id }, data: { currentRideId: null } });
      return loadRide(current.id);
    });
    emitRideUpdate(ride, passengerView(ride));
    await notifyUser(getIo(), {
      userId: ride.userId,
      title: 'Nouveau chauffeur en recherche',
      body: 'Votre chauffeur a dû annuler. Nous cherchons un autre chauffeur à proximité.',
    });
    dispatchNext(ride.id).catch((err) => console.error('[dispatch]', err.message));
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// GET /api/rides/driver/history — courses du chauffeur
async function listDriverRides(req, res, next) {
  try {
    const ident = driverIdentity(req.auth);
    const rides = await prisma.ride.findMany({
      where: ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId },
      include: RIDE_INCLUDE,
      orderBy: { requestedAt: 'desc' },
      take: 100,
    });
    const settings = rides.length ? await getRideSettings(rides[0].countryId) : { commissionPercent: 0 };
    res.json(rides.map((r) => driverView(r, settings.commissionPercent)));
  } catch (err) { next(err); }
}

// GET /api/rides/driver/earnings?days=7 — gains du chauffeur
async function driverEarnings(req, res, next) {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    const ident = driverIdentity(req.auth);
    const ctx = await presence.loadDriverContext(req.auth);
    const settings = await getRideSettings(ctx.countryId);
    const since = new Date(Date.now() - days * 24 * 3600 * 1000);
    const rides = await prisma.ride.findMany({
      where: {
        ...(ident.independentDriverId ? { independentDriverId: ident.independentDriverId } : { driverId: ident.driverId }),
        status: 'COMPLETED', completedAt: { gte: since },
      },
      select: { finalPrice: true, discount: true, currency: true, completedAt: true, actualDistanceKm: true, distanceKm: true },
    });
    const gross = rides.reduce((s, r) => s + (r.finalPrice || 0) + (r.discount || 0), 0);
    const commission = Math.round((gross * settings.commissionPercent) / 100);
    const country = await countryService.getCountry(ctx.countryId);
    res.json({
      days,
      rides: rides.length,
      currency: country?.currency,
      gross,
      commission,
      net: gross - commission,
      commissionPercent: settings.commissionPercent,
      distanceKm: Math.round(rides.reduce((s, r) => s + (r.actualDistanceKm ?? r.distanceKm), 0) * 10) / 10,
    });
  } catch (err) { next(err); }
}

module.exports = {
  getOptions, estimate, proposals, requestRide, getActiveRide, listMyRides, getRide, getRideLocations, cancelRide, rateRide,
  getReceipt, getSharedRide, getDriverState, driverOnline, driverOffline, driverLocation, acceptOffer, declineOffer,
  driverArrived, startRide, completeRide, driverCancel, listDriverRides, driverEarnings, buildReceipt,
};
