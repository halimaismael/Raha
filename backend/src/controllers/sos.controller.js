const prisma = require('../config/db');
const { emit, getIo } = require('../services/ride/ride.events');
const { getRideSettings } = require('../services/ride/pricing.service');
const { adminCountryFilter, canAdminCountry } = require('../middleware/auth');
const { notifyUser } = require('../utils/notify.util');

// ============================================================
// Bouton SOS — passager ou chauffeur, pendant une course à la demande ou
// une réservation. L'alerte est enregistrée, envoyée en temps réel à
// Raha Ops (salle ops:<pays>) avec la position, et l'app reçoit le numéro
// d'urgence local s'il est configuré pour le pays.
// ============================================================

function actorOf(auth) {
  if (auth.role === 'USER') return { raisedBy: 'PASSENGER', userId: auth.id };
  if (auth.role === 'INDEPENDENT_DRIVER') return { raisedBy: 'DRIVER', independentDriverId: auth.id };
  if (auth.role === 'AGENCY_DRIVER') return { raisedBy: 'DRIVER', driverId: auth.id };
  return null;
}

// POST /api/sos { rideId?, bookingId?, lat?, lng?, message? }
async function raiseSos(req, res, next) {
  try {
    const actor = actorOf(req.auth);
    if (!actor) return res.status(403).json({ message: 'Accès refusé' });
    const { rideId, bookingId, message } = req.body || {};
    const lat = Number.isFinite(Number(req.body?.lat)) ? Number(req.body.lat) : null;
    const lng = Number.isFinite(Number(req.body?.lng)) ? Number(req.body.lng) : null;

    let countryId = req.countryId;
    let ride = null;
    if (rideId) {
      ride = await prisma.ride.findUnique({ where: { id: String(rideId) } });
      const involved = ride && (ride.userId === req.auth.id || ride.independentDriverId === req.auth.id || ride.driverId === req.auth.id);
      if (!involved) return res.status(404).json({ message: 'Course introuvable' });
      countryId = ride.countryId;
    } else if (bookingId) {
      const booking = await prisma.booking.findUnique({ where: { id: String(bookingId) } });
      const involved = booking && (booking.userId === req.auth.id || booking.independentDriverId === req.auth.id || booking.driverId === req.auth.id);
      if (!involved) return res.status(404).json({ message: 'Réservation introuvable' });
      countryId = booking.countryId;
    }

    // Sans position envoyée, on prend la dernière position connue de la course
    let position = { lat, lng };
    if ((lat == null || lng == null) && ride) {
      const last = await prisma.rideLocation.findFirst({ where: { rideId: ride.id }, orderBy: { createdAt: 'desc' } });
      position = last ? { lat: last.lat, lng: last.lng } : { lat: ride.pickupLat, lng: ride.pickupLng };
    }

    const alert = await prisma.sosAlert.create({
      data: {
        countryId,
        rideId: ride ? ride.id : null,
        bookingId: bookingId ? String(bookingId) : null,
        ...actor,
        lat: position.lat,
        lng: position.lng,
        message: message ? String(message).slice(0, 500) : null,
      },
    });
    const payload = { ...alert, rideReference: ride?.reference || null };
    emit(`ops:${countryId}`, 'sos:new', payload);
    emit('ops:all', 'sos:new', payload);

    const settings = await getRideSettings(countryId);
    if (actor.userId) {
      await notifyUser(getIo(), {
        userId: actor.userId,
        title: 'Alerte SOS envoyée',
        body: "L'équipe Maya a reçu votre alerte et votre position. Restez en lieu sûr.",
      });
    }
    res.status(201).json({ id: alert.id, status: alert.status, emergencyNumber: settings.emergencyNumber });
  } catch (err) { next(err); }
}

// ---- Raha Ops ----

// GET /api/sos?status=OPEN&country=KM
async function listSos(req, res, next) {
  try {
    const country = adminCountryFilter(req);
    const status = req.query.status ? String(req.query.status).split(',') : undefined;
    const alerts = await prisma.sosAlert.findMany({
      where: { ...(country ? { countryId: country } : {}), ...(status ? { status: { in: status } } : {}) },
      include: {
        ride: {
          select: {
            reference: true, status: true, pickupName: true, dropoffName: true, vehicleId: true,
            user: { select: { firstName: true, lastName: true, phone: true } },
            independentDriver: { select: { firstName: true, lastName: true, phone: true } },
            driver: { select: { name: true, phone: true } },
            vehicle: { select: { brand: true, model: true, plateNumber: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    // Coordonnées de la personne qui a lancé l'alerte (hors course)
    const userIds = alerts.filter((a) => a.userId && !a.ride).map((a) => a.userId);
    const users = userIds.length ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, firstName: true, lastName: true, phone: true } }) : [];
    const byId = new Map(users.map((u) => [u.id, u]));
    res.json(alerts.map((a) => ({ ...a, user: a.userId ? byId.get(a.userId) || null : null })));
  } catch (err) { next(err); }
}

// PATCH /api/sos/:id { status: ACKNOWLEDGED|RESOLVED, note? }
async function updateSos(req, res, next) {
  try {
    const alert = await prisma.sosAlert.findUnique({ where: { id: req.params.id } });
    if (!alert || !canAdminCountry(req.auth, alert.countryId)) return res.status(404).json({ message: 'Alerte introuvable' });
    const status = req.body?.status;
    if (!['ACKNOWLEDGED', 'RESOLVED'].includes(status)) return res.status(400).json({ message: 'Statut invalide' });
    const admin = await prisma.superAdmin.findUnique({ where: { id: req.auth.id }, select: { name: true } });
    const now = new Date();
    const updated = await prisma.sosAlert.update({
      where: { id: alert.id },
      data: {
        status,
        handledBy: admin?.name || alert.handledBy,
        acknowledgedAt: alert.acknowledgedAt || now,
        ...(status === 'RESOLVED' ? { resolvedAt: now } : {}),
        ...(req.body.note ? { resolutionNote: String(req.body.note).slice(0, 1000) } : {}),
      },
    });
    emit(`ops:${alert.countryId}`, 'sos:updated', updated);
    emit('ops:all', 'sos:updated', updated);
    res.json(updated);
  } catch (err) { next(err); }
}

module.exports = { raiseSos, listSos, updateSos };
