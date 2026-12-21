const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const countryService = require('../services/country.service');
const { providersForCountry } = require('../services/payment/providers');
const { isGlobalAdmin, canAdminCountry } = require('../middleware/auth');

// ---- Public (app mobile, plateformes web) ----

// GET /api/countries — pays actifs (liste légère pour le sélecteur de pays / d'indicatif)
async function listCountries(req, res, next) {
  try {
    const countries = await countryService.listCountries();
    res.json(countries.map((c) => countryService.toPublic(c)));
  } catch (err) { next(err); }
}

// GET /api/countries/:id — configuration complète d'un pays : carte, villes,
// services ouverts, fournisseurs de paiement, documents exigés...
async function getCountry(req, res, next) {
  try {
    const country = await countryService.getCountry(req.params.id);
    if (!country) return res.status(404).json({ message: 'Pays introuvable' });
    res.json({
      ...countryService.toPublic(country, { withDetails: true }),
      paymentProviders: providersForCountry(country),
    });
  } catch (err) { next(err); }
}

// GET /api/services?country=XX — catalogue des services ouverts dans le pays en contexte
async function listServices(req, res, next) {
  try {
    res.json(countryService.servicesOf(req.country));
  } catch (err) { next(err); }
}

// ---- Super-admin ----

// GET /api/countries/admin/all — tous les pays (actifs ou non) avec leur configuration
async function adminListCountries(req, res, next) {
  try {
    const countries = await prisma.country.findMany({
      include: {
        cities: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
        services: { include: { service: true } },
        _count: { select: { users: true, agencies: true, independentDrivers: true, bookings: true } },
      },
      orderBy: { name: 'asc' },
    });
    const visible = isGlobalAdmin(req.auth) ? countries : countries.filter((c) => c.id === req.auth.countryId);
    res.json(visible);
  } catch (err) { next(err); }
}

const EDITABLE_FIELDS = [
  'name', 'nameEn', 'flag', 'currency', 'currencyDecimals', 'dialCode', 'timezone', 'defaultLocale',
  'languages', 'active', 'mapCenterLat', 'mapCenterLng', 'mapLatitudeDelta', 'mapLongitudeDelta',
  'averageSpeedKmh', 'paymentProviders', 'smsProvider', 'smsUnitCostUsdCents', 'driverDocuments', 'weatherUrl',
];
// Un admin pays peut régler l'opérationnel de son pays, pas son identité ni son ouverture.
const COUNTRY_ADMIN_FIELDS = ['averageSpeedKmh', 'driverDocuments', 'mapCenterLat', 'mapCenterLng', 'mapLatitudeDelta', 'mapLongitudeDelta', 'weatherUrl'];

// PATCH /api/countries/:id — modifier la configuration d'un pays
async function updateCountry(req, res, next) {
  try {
    const id = String(req.params.id).toUpperCase();
    if (!canAdminCountry(req.auth, id)) return res.status(403).json({ message: 'Accès refusé pour ce pays' });
    const allowed = isGlobalAdmin(req.auth) ? EDITABLE_FIELDS : COUNTRY_ADMIN_FIELDS;
    const data = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    const country = await prisma.country.update({ where: { id }, data });
    countryService.invalidate();
    res.json(country);
  } catch (err) { next(err); }
}

// PUT /api/countries/:id/services/:serviceId  { active } — ouvrir / fermer un service dans un pays
async function setCountryService(req, res, next) {
  try {
    const countryId = String(req.params.id).toUpperCase();
    if (!canAdminCountry(req.auth, countryId)) return res.status(403).json({ message: 'Accès refusé pour ce pays' });
    const active = req.body.active !== false;
    const entry = await prisma.serviceCountry.upsert({
      where: { serviceId_countryId: { serviceId: req.params.serviceId, countryId } },
      update: { active },
      create: { serviceId: req.params.serviceId, countryId, active },
    });
    countryService.invalidate();
    res.json(entry);
  } catch (err) { next(err); }
}

// POST /api/countries/:id/cities  { name, lat, lng, averageSpeedKmh?, bounds? }
async function createCity(req, res, next) {
  try {
    const countryId = String(req.params.id).toUpperCase();
    if (!canAdminCountry(req.auth, countryId)) return res.status(403).json({ message: 'Accès refusé pour ce pays' });
    const { name, lat, lng, averageSpeedKmh, isCapital, bounds } = req.body;
    if (!name || lat == null || lng == null) return res.status(400).json({ message: 'name, lat et lng requis' });
    const city = await prisma.city.create({
      data: {
        countryId, name, lat: Number(lat), lng: Number(lng),
        averageSpeedKmh: averageSpeedKmh ? Number(averageSpeedKmh) : null,
        isCapital: !!isCapital,
        ...(bounds ? { minLat: bounds.minLat, maxLat: bounds.maxLat, minLng: bounds.minLng, maxLng: bounds.maxLng } : {}),
      },
    });
    countryService.invalidate();
    res.status(201).json(city);
  } catch (err) { next(err); }
}

// PATCH /api/countries/cities/:cityId — vitesse moyenne, limites, activation...
async function updateCity(req, res, next) {
  try {
    const city = await prisma.city.findUnique({ where: { id: req.params.cityId } });
    if (!city) return res.status(404).json({ message: 'Ville introuvable' });
    if (!canAdminCountry(req.auth, city.countryId)) return res.status(403).json({ message: 'Accès refusé pour ce pays' });
    const { name, lat, lng, averageSpeedKmh, active, minLat, maxLat, minLng, maxLng } = req.body;
    const updated = await prisma.city.update({
      where: { id: city.id },
      data: { name, lat, lng, averageSpeedKmh, active, minLat, maxLat, minLng, maxLng },
    });
    countryService.invalidate();
    res.json(updated);
  } catch (err) { next(err); }
}

// ---- Admins par pays (super-admin global uniquement) ----

// GET /api/countries/admin/admins
async function listAdmins(req, res, next) {
  try {
    const admins = await prisma.superAdmin.findMany({
      select: { id: true, name: true, email: true, scope: true, countryId: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    res.json(admins);
  } catch (err) { next(err); }
}

// POST /api/countries/admin/admins  { name, email, password, countryId }  — crée un admin pays
async function createCountryAdmin(req, res, next) {
  try {
    const { name, email, password, countryId } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ message: 'Nom, email et mot de passe (6 caractères minimum) requis' });
    }
    const country = await countryService.getCountry(countryId);
    if (!country) return res.status(400).json({ message: 'Pays inconnu' });
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await prisma.superAdmin.create({
      data: { name, email, passwordHash, scope: 'COUNTRY', countryId: country.id },
      select: { id: true, name: true, email: true, scope: true, countryId: true, createdAt: true },
    });
    res.status(201).json(admin);
  } catch (err) { next(err); }
}

// DELETE /api/countries/admin/admins/:id — retire un admin pays (jamais un admin global)
async function deleteCountryAdmin(req, res, next) {
  try {
    const admin = await prisma.superAdmin.findUnique({ where: { id: req.params.id } });
    if (!admin) return res.status(404).json({ message: 'Admin introuvable' });
    if (admin.scope !== 'COUNTRY') return res.status(400).json({ message: 'Un admin global ne peut pas être supprimé ici' });
    await prisma.superAdmin.delete({ where: { id: admin.id } });
    res.status(204).send();
  } catch (err) { next(err); }
}

module.exports = {
  listCountries, getCountry, listServices,
  adminListCountries, updateCountry, setCountryService, createCity, updateCity,
  listAdmins, createCountryAdmin, deleteCountryAdmin,
};
