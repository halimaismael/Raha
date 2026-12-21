const prisma = require('../config/db');
const countryService = require('../services/country.service');
const { adminCountryFilter, canAdminCountry } = require('../middleware/auth');
const { defaultFare, RIDE_VEHICLE_TYPES } = require('../config/fares.data');
const { getRideSettings } = require('../services/ride/pricing.service');
const { normalizeCode } = require('../services/ride/promo.service');
const { RIDE_INCLUDE, adminView } = require('../services/ride/ride.view');
const { parseAmount } = require('../utils/money');

// ============================================================
// Raha Ops — courses à la demande : suivi, tarifs, réglages, codes promo.
// Un admin pays ne voit et ne modifie que son pays.
// ============================================================

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function forbidden(res) {
  return res.status(403).json({ message: 'Action limitée à votre pays' });
}

// Pays demandé pour un écran "un seul pays" (tarifs, réglages)
function targetCountry(req) {
  return adminCountryFilter(req) || String(req.params.countryId || req.query.country || req.body?.countryId || 'KM').toUpperCase();
}

// ---- Suivi des courses ----

// GET /api/rides/admin/list?country=KM&status=SEARCHING,IN_PROGRESS
async function listRides(req, res, next) {
  try {
    const country = adminCountryFilter(req);
    const status = req.query.status ? String(req.query.status).split(',') : undefined;
    const rides = await prisma.ride.findMany({
      where: { ...(country ? { countryId: country } : {}), ...(status ? { status: { in: status } } : {}) },
      include: RIDE_INCLUDE,
      orderBy: { requestedAt: 'desc' },
      take: Math.min(Number(req.query.limit) || 100, 300),
    });
    res.json(rides.map(adminView));
  } catch (err) { next(err); }
}

// GET /api/rides/admin/stats?country=KM — chiffres du jour et chauffeurs en ligne
async function rideStats(req, res, next) {
  try {
    const country = adminCountryFilter(req);
    const where = country ? { countryId: country } : {};
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
    const [byStatus, revenue, online, busy, openSos] = await Promise.all([
      prisma.ride.groupBy({ by: ['status'], where: { ...where, requestedAt: { gte: since } }, _count: true }),
      prisma.ride.groupBy({ by: ['currency'], where: { ...where, status: 'COMPLETED', completedAt: { gte: since } }, _sum: { finalPrice: true }, _count: true }),
      prisma.driverPresence.count({ where: { ...where, online: true, locationUpdatedAt: { gte: staleBefore } } }),
      prisma.driverPresence.count({ where: { ...where, online: true, currentRideId: { not: null } } }),
      prisma.sosAlert.count({ where: { ...where, status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }),
    ]);
    res.json({
      last24h: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      revenue24h: revenue.map((r) => ({ currency: r.currency, amount: r._sum.finalPrice || 0, rides: r._count })),
      driversOnline: online,
      driversBusy: busy,
      openSos,
    });
  } catch (err) { next(err); }
}

// GET /api/rides/admin/drivers-online?country=KM — positions des chauffeurs en ligne (carte)
async function onlineDrivers(req, res, next) {
  try {
    const country = adminCountryFilter(req);
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
    const rows = await prisma.driverPresence.findMany({
      where: { ...(country ? { countryId: country } : {}), online: true, locationUpdatedAt: { gte: staleBefore } },
      take: 1000,
    });
    res.json(rows);
  } catch (err) { next(err); }
}

// ---- Tarifs ----

// GET /api/fares/:countryId — grille effective du pays (défauts + grilles saisies)
async function listFares(req, res, next) {
  try {
    const countryId = targetCountry(req);
    if (!canAdminCountry(req.auth, countryId)) return forbidden(res);
    const country = await countryService.getCountry(countryId);
    if (!country) return res.status(404).json({ message: 'Pays introuvable' });
    const rules = await prisma.fareRule.findMany({ where: { countryId }, include: { city: { select: { name: true } } } });
    const countryLevel = RIDE_VEHICLE_TYPES.map((t) => rules.find((r) => r.cityId === null && r.vehicleType === t) || defaultFare(country, t));
    res.json({
      country: { id: country.id, name: country.name, currency: country.currency, currencyDecimals: country.currencyDecimals },
      cities: country.cities.map((c) => ({ id: c.id, name: c.name })),
      countryRules: countryLevel,
      cityRules: rules.filter((r) => r.cityId !== null),
      settings: await getRideSettings(countryId),
    });
  } catch (err) { next(err); }
}

const AMOUNT_FIELDS = ['baseFare', 'perKm', 'perMinute', 'minimumFare', 'bookingFee', 'cancellationFee', 'roundingUnit'];

// PUT /api/fares/:countryId { vehicleType, cityId?, baseFare, perKm, ... } — crée ou remplace une grille
async function upsertFare(req, res, next) {
  try {
    const countryId = targetCountry(req);
    if (!canAdminCountry(req.auth, countryId)) return forbidden(res);
    const country = await countryService.getCountry(countryId);
    if (!country) return res.status(404).json({ message: 'Pays introuvable' });
    const b = req.body || {};
    if (!RIDE_VEHICLE_TYPES.includes(b.vehicleType)) throw badRequest('Type de véhicule invalide');
    const cityId = b.cityId || null;
    if (cityId && !country.cities.some((c) => c.id === cityId)) throw badRequest('Ville inconnue pour ce pays');

    const base = defaultFare(country, b.vehicleType);
    const data = { currency: country.currency };
    for (const f of AMOUNT_FIELDS) data[f] = b[f] === undefined ? base[f] : parseAmount(b[f]);
    if (data.roundingUnit < 1) data.roundingUnit = 1;
    data.freeCancellationMinutes = Math.max(0, parseInt(b.freeCancellationMinutes ?? base.freeCancellationMinutes, 10) || 0);
    data.surgeEnabled = b.surgeEnabled === undefined ? true : !!b.surgeEnabled;
    data.maxSurgeX100 = Math.min(500, Math.max(100, parseInt(b.maxSurgeX100 ?? 200, 10) || 200));
    data.manualSurgeX100 = b.manualSurgeX100 ? Math.min(500, Math.max(100, parseInt(b.manualSurgeX100, 10))) : null;
    data.active = b.active === undefined ? true : !!b.active;

    const existing = await prisma.fareRule.findFirst({ where: { countryId, cityId, vehicleType: b.vehicleType } });
    const rule = existing
      ? await prisma.fareRule.update({ where: { id: existing.id }, data })
      : await prisma.fareRule.create({ data: { ...data, countryId, cityId, vehicleType: b.vehicleType } });
    res.json(rule);
  } catch (err) { next(err); }
}

// DELETE /api/fares/rule/:id — retour aux valeurs par défaut / du pays
async function deleteFare(req, res, next) {
  try {
    const rule = await prisma.fareRule.findUnique({ where: { id: req.params.id } });
    if (!rule) return res.status(404).json({ message: 'Grille introuvable' });
    if (!canAdminCountry(req.auth, rule.countryId)) return forbidden(res);
    await prisma.fareRule.delete({ where: { id: rule.id } });
    res.status(204).send();
  } catch (err) { next(err); }
}

// PUT /api/fares/:countryId/settings { enabled, offerTimeoutSec, ... }
async function updateSettings(req, res, next) {
  try {
    const countryId = targetCountry(req);
    if (!canAdminCountry(req.auth, countryId)) return forbidden(res);
    const b = req.body || {};
    const int = (v, min, max) => Math.min(max, Math.max(min, parseInt(v, 10)));
    const num = (v, min, max) => Math.min(max, Math.max(min, Number(v)));
    const data = {};
    if (b.enabled !== undefined) data.enabled = !!b.enabled;
    if (b.offerTimeoutSec !== undefined) data.offerTimeoutSec = int(b.offerTimeoutSec, 10, 120);
    if (b.searchRadiusKm !== undefined) data.searchRadiusKm = num(b.searchRadiusKm, 0.5, 50);
    if (b.maxSearchRadiusKm !== undefined) data.maxSearchRadiusKm = num(b.maxSearchRadiusKm, 1, 100);
    if (b.maxOffers !== undefined) data.maxOffers = int(b.maxOffers, 1, 50);
    if (b.searchTimeoutSec !== undefined) data.searchTimeoutSec = int(b.searchTimeoutSec, 30, 1800);
    if (b.locationStaleSec !== undefined) data.locationStaleSec = int(b.locationStaleSec, 30, 900);
    if (b.commissionPercent !== undefined) data.commissionPercent = int(b.commissionPercent, 0, 50);
    if (b.emergencyNumber !== undefined) data.emergencyNumber = b.emergencyNumber ? String(b.emergencyNumber).trim().slice(0, 20) : null;
    if (Object.values(data).some((v) => typeof v === 'number' && Number.isNaN(v))) throw badRequest('Valeur numérique invalide');
    const current = await getRideSettings(countryId);
    const { isDefault, countryId: _c, updatedAt, ...defaults } = current;
    const settings = await prisma.rideSettings.upsert({
      where: { countryId },
      create: { ...defaults, ...data, countryId },
      update: data,
    });
    res.json(settings);
  } catch (err) { next(err); }
}

// ---- Codes promo ----

// GET /api/promos?country=KM
async function listPromos(req, res, next) {
  try {
    const country = adminCountryFilter(req);
    const promos = await prisma.promoCode.findMany({
      // Un admin pays voit ses codes et les codes globaux
      where: country ? { OR: [{ countryId: country }, { countryId: null }] } : {},
      orderBy: { createdAt: 'desc' },
    });
    res.json(promos);
  } catch (err) { next(err); }
}

function promoData(b, { partial = false } = {}) {
  const data = {};
  if (!partial || b.code !== undefined) {
    const code = normalizeCode(b.code);
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw badRequest('Code : 3 à 30 lettres, chiffres, - ou _');
    data.code = code;
  }
  if (!partial || b.discountType !== undefined) {
    if (!['PERCENT', 'FIXED'].includes(b.discountType)) throw badRequest('Type de réduction invalide');
    data.discountType = b.discountType;
  }
  if (!partial || b.value !== undefined) data.value = parseAmount(b.value);
  if (b.description !== undefined) data.description = b.description ? String(b.description).slice(0, 200) : null;
  if (b.maxDiscount !== undefined) data.maxDiscount = parseAmount(b.maxDiscount, { allowNull: true });
  if (b.minFare !== undefined) data.minFare = parseAmount(b.minFare, { allowNull: true });
  if (b.maxUses !== undefined) data.maxUses = b.maxUses === null || b.maxUses === '' ? null : parseAmount(b.maxUses);
  if (b.maxUsesPerUser !== undefined) data.maxUsesPerUser = Math.max(1, parseInt(b.maxUsesPerUser, 10) || 1);
  if (b.firstRideOnly !== undefined) data.firstRideOnly = !!b.firstRideOnly;
  if (b.active !== undefined) data.active = !!b.active;
  if (b.startsAt !== undefined) data.startsAt = b.startsAt ? new Date(b.startsAt) : null;
  if (b.endsAt !== undefined) data.endsAt = b.endsAt ? new Date(b.endsAt) : null;
  if (data.discountType === 'PERCENT' && data.value !== undefined && (data.value < 1 || data.value > 100)) {
    throw badRequest('Pourcentage entre 1 et 100');
  }
  return data;
}

// POST /api/promos { code, countryId?, discountType, value, ... }
async function createPromo(req, res, next) {
  try {
    const b = req.body || {};
    const data = promoData(b);
    let countryId = b.countryId ? String(b.countryId).toUpperCase() : null;
    const scoped = adminCountryFilter(req);
    if (req.auth.scope === 'COUNTRY') countryId = scoped; // un admin pays crée toujours pour son pays
    if (countryId && !canAdminCountry(req.auth, countryId)) return forbidden(res);
    if (data.discountType === 'FIXED') {
      if (!countryId) throw badRequest('Une réduction en montant fixe doit être liée à un pays (devise)');
      const country = await countryService.getCountry(countryId);
      if (!country) throw badRequest('Pays inconnu');
      data.currency = country.currency;
    }
    const promo = await prisma.promoCode.create({ data: { ...data, countryId } });
    res.status(201).json(promo);
  } catch (err) { next(err); }
}

// PATCH /api/promos/:id
async function updatePromo(req, res, next) {
  try {
    const promo = await prisma.promoCode.findUnique({ where: { id: req.params.id } });
    if (!promo) return res.status(404).json({ message: 'Code introuvable' });
    if (promo.countryId ? !canAdminCountry(req.auth, promo.countryId) : req.auth.scope === 'COUNTRY') return forbidden(res);
    const data = promoData(req.body || {}, { partial: true });
    const updated = await prisma.promoCode.update({ where: { id: promo.id }, data });
    res.json(updated);
  } catch (err) { next(err); }
}

module.exports = {
  listRides, rideStats, onlineDrivers, listFares, upsertFare, deleteFare, updateSettings, listPromos, createPromo, updatePromo,
};
