const prisma = require('../../config/db');
const { emit } = require('./ride.events');
const { RIDE_VEHICLE_TYPES } = require('../../config/fares.data');

// ------------------------------------------------------------
// Présence des chauffeurs (en ligne / hors ligne) et position en direct.
// Fonctionne pour les deux profils de chauffeurs :
//   - INDEPENDENT_DRIVER : véhicule choisi parmi les siens ;
//   - AGENCY_DRIVER      : le véhicule que son agence lui a affecté.
// ------------------------------------------------------------

// Fréquences d'enregistrement (les positions arrivent toutes les ~5 s)
const RIDE_PING_MIN_INTERVAL_MS = 4000;
const VEHICLE_SYNC_INTERVAL_MS = 30000;
const lastRidePing = new Map(); // rideId -> timestamp
const lastVehicleSync = new Map(); // vehicleId -> timestamp

function httpError(status, message) {
  const err = new Error(message);
  err.statusCode = status;
  return err;
}

function presenceWhere(auth) {
  if (auth.role === 'INDEPENDENT_DRIVER') return { independentDriverId: auth.id };
  if (auth.role === 'AGENCY_DRIVER') return { driverId: auth.id };
  throw httpError(403, 'Réservé aux chauffeurs');
}

// Profil chauffeur + pays + véhicules utilisables en course à la demande
async function loadDriverContext(auth) {
  if (auth.role === 'INDEPENDENT_DRIVER') {
    const d = await prisma.independentDriver.findUnique({
      where: { id: auth.id },
      include: { vehicles: { where: { status: 'ACTIVE', type: { in: RIDE_VEHICLE_TYPES } } } },
    });
    if (!d) throw httpError(404, 'Chauffeur introuvable');
    if (d.status !== 'APPROVED') throw httpError(403, "Votre dossier doit être validé par Maya avant de recevoir des courses");
    return { countryId: d.countryId, vehicles: d.vehicles, name: `${d.firstName} ${d.lastName}` };
  }
  if (auth.role === 'AGENCY_DRIVER') {
    const d = await prisma.driver.findUnique({ where: { id: auth.id }, include: { agency: true, vehicle: true } });
    if (!d) throw httpError(404, 'Chauffeur introuvable');
    if (!d.active || d.agency.status !== 'APPROVED') throw httpError(403, 'Compte chauffeur ou agence inactif');
    const vehicles = d.vehicle && d.vehicle.status === 'ACTIVE' && RIDE_VEHICLE_TYPES.includes(d.vehicle.type) ? [d.vehicle] : [];
    return { countryId: d.agency.countryId, vehicles, name: d.name };
  }
  throw httpError(403, 'Réservé aux chauffeurs');
}

function validCoords(lat, lng) {
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

async function getPresence(auth) {
  return prisma.driverPresence.findUnique({ where: presenceWhere(auth) });
}

// Passer en ligne avec un véhicule
async function goOnline(auth, { vehicleId, lat, lng }) {
  const ctx = await loadDriverContext(auth);
  if (!ctx.vehicles.length) {
    throw httpError(400, 'Aucun véhicule actif (taxi, voiture ou camion) disponible pour les courses à la demande');
  }
  const vehicle = vehicleId ? ctx.vehicles.find((v) => v.id === vehicleId) : ctx.vehicles[0];
  if (!vehicle) throw httpError(400, 'Véhicule non utilisable pour les courses à la demande');
  const where = presenceWhere(auth);
  const position = validCoords(lat, lng)
    ? { lat: Number(lat), lng: Number(lng), locationUpdatedAt: new Date() }
    : {};
  return prisma.driverPresence.upsert({
    where,
    create: {
      ...where, countryId: ctx.countryId, vehicleId: vehicle.id, vehicleType: vehicle.type,
      online: true, onlineSince: new Date(), ...position,
    },
    update: {
      countryId: ctx.countryId, vehicleId: vehicle.id, vehicleType: vehicle.type,
      online: true, onlineSince: new Date(), ...position,
    },
  });
}

async function goOffline(auth) {
  const presence = await getPresence(auth);
  if (!presence) return null;
  if (presence.currentRideId) throw httpError(409, 'Terminez votre course en cours avant de passer hors ligne');
  return prisma.driverPresence.update({ where: { id: presence.id }, data: { online: false } });
}

// Nouvelle position GPS du chauffeur (socket ou REST)
async function updateLocation(auth, { lat, lng, heading, speedKmh }) {
  if (!validCoords(lat, lng)) throw httpError(400, 'Position invalide');
  const where = presenceWhere(auth);
  const presence = await prisma.driverPresence.findUnique({ where });
  if (!presence) return null; // jamais passé en ligne
  const now = new Date();
  const point = {
    lat: Number(lat), lng: Number(lng),
    heading: Number.isFinite(Number(heading)) ? Number(heading) : null,
    speedKmh: Number.isFinite(Number(speedKmh)) ? Number(speedKmh) : null,
  };
  const updated = await prisma.driverPresence.update({ where: { id: presence.id }, data: { ...point, locationUpdatedAt: now } });

  // Position du véhicule pour la recherche classique (ETA des véhicules à proximité)
  if (presence.vehicleId && now - (lastVehicleSync.get(presence.vehicleId) || 0) > VEHICLE_SYNC_INTERVAL_MS) {
    lastVehicleSync.set(presence.vehicleId, now.getTime());
    prisma.vehicle.update({
      where: { id: presence.vehicleId },
      data: { currentLat: point.lat, currentLng: point.lng, locationUpdatedAt: now },
    }).catch(() => {});
  }

  // Course en cours : suivi en direct par le passager et la page de partage
  if (presence.currentRideId) {
    const ride = await prisma.ride.findUnique({
      where: { id: presence.currentRideId },
      select: { id: true, shareToken: true, status: true, userId: true },
    });
    if (ride && ['DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(ride.status)) {
      const payload = { rideId: ride.id, ...point, at: now };
      emit(`user:${ride.userId}`, 'ride:driver_location', payload);
      emit(`share:${ride.shareToken}`, 'ride:driver_location', payload);
      if (now - (lastRidePing.get(ride.id) || 0) >= RIDE_PING_MIN_INTERVAL_MS) {
        lastRidePing.set(ride.id, now.getTime());
        await prisma.rideLocation.create({ data: { rideId: ride.id, ...point } });
      }
    }
  }
  return updated;
}

function forgetRide(rideId) {
  lastRidePing.delete(rideId);
}

module.exports = { goOnline, goOffline, updateLocation, getPresence, loadDriverContext, presenceWhere, forgetRide, httpError };
