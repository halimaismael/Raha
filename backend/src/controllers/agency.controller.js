const prisma = require('../config/db');
const { adminCountryFilter, canAdminCountry } = require('../middleware/auth');
const { normalizePhone } = require('../utils/phone');

// GET /api/agencies?city=Moroni  (public - utilisé par l'app mobile pour choisir une agence)
async function listAgencies(req, res, next) {
  try {
    const { city } = req.query;
    const agencies = await prisma.agency.findMany({
      where: {
        status: 'APPROVED',
        countryId: req.countryId,
        ...(city ? { city } : {}),
      },
      select: {
        id: true, name: true, description: true, logoUrl: true,
        city: true, cityId: true, countryId: true, phone: true,
        _count: { select: { vehicles: true, trips: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json(agencies);
  } catch (err) { next(err); }
}

// GET /api/agencies/:id (public)
async function getAgency(req, res, next) {
  try {
    const agency = await prisma.agency.findUnique({
      where: { id: req.params.id },
      include: {
        vehicles: { where: { status: 'ACTIVE' } },
        trips: {
          where: { status: 'SCHEDULED', departureTime: { gte: new Date() } },
          orderBy: { departureTime: 'asc' },
          take: 20,
        },
      },
    });
    if (!agency) return res.status(404).json({ message: "Agence introuvable" });
    res.json(agency);
  } catch (err) { next(err); }
}

// PATCH /api/agencies/me (admin agence connecté)
async function updateMyAgency(req, res, next) {
  try {
    const { agencyId } = req.auth;
    const { name, description, logoUrl, phone: rawPhone, email, address, city, cityId } = req.body;
    const current = await prisma.agency.findUnique({ where: { id: agencyId } });
    if (!current) return res.status(404).json({ message: "Agence introuvable" });
    let phone;
    if (rawPhone !== undefined) {
      phone = normalizePhone(rawPhone, current.countryId);
      if (!phone) return res.status(400).json({ message: "Numéro de téléphone invalide (format international attendu)" });
    }
    // La ville doit appartenir au pays de l'agence (le pays, lui, ne change pas ici)
    let cityData = city !== undefined ? { city } : {};
    if (cityId) {
      const cityRef = await prisma.city.findFirst({ where: { id: cityId, countryId: current.countryId } });
      if (!cityRef) return res.status(400).json({ message: "Ville inconnue pour le pays de l'agence" });
      cityData = { cityId: cityRef.id, city: cityRef.name };
    }
    const agency = await prisma.agency.update({
      where: { id: agencyId },
      data: { name, description, logoUrl, phone, email, address, ...cityData },
    });
    res.json(agency);
  } catch (err) { next(err); }
}

// GET /api/agencies/me (dashboard admin agence)
async function getMyAgency(req, res, next) {
  try {
    const { agencyId } = req.auth;
    const agency = await prisma.agency.findUnique({
      where: { id: agencyId },
      include: {
        country: true,
        _count: { select: { vehicles: true, drivers: true, trips: true, bookings: true } },
      },
    });
    res.json(agency);
  } catch (err) { next(err); }
}

// ---- Super-admin Raha (tableau de bord "Agence Raha") ----

// GET /api/agencies/admin/all — toutes les agences, quel que soit leur statut.
async function listAllAgencies(req, res, next) {
  try {
    const countryId = adminCountryFilter(req);
    const agencies = await prisma.agency.findMany({
      where: countryId ? { countryId } : {},
      select: {
        id: true, name: true, professionalCode: true, type: true, status: true,
        city: true, countryId: true, phone: true, email: true, createdAt: true,
        _count: { select: { vehicles: true, drivers: true, trips: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(agencies);
  } catch (err) { next(err); }
}

// PATCH /api/agencies/:id/approve
async function approveAgency(req, res, next) {
  try {
    const existing = await prisma.agency.findUnique({ where: { id: req.params.id }, select: { countryId: true } });
    if (!existing) return res.status(404).json({ message: "Agence introuvable" });
    if (!canAdminCountry(req.auth, existing.countryId)) return res.status(403).json({ message: "Agence d'un autre pays" });
    const agency = await prisma.agency.update({
      where: { id: req.params.id },
      data: { status: 'APPROVED' },
    });
    res.json({ message: `${agency.name} est maintenant validée.`, agency });
  } catch (err) { next(err); }
}

// PATCH /api/agencies/:id/suspend
async function suspendAgency(req, res, next) {
  try {
    const existing = await prisma.agency.findUnique({ where: { id: req.params.id }, select: { countryId: true } });
    if (!existing) return res.status(404).json({ message: "Agence introuvable" });
    if (!canAdminCountry(req.auth, existing.countryId)) return res.status(403).json({ message: "Agence d'un autre pays" });
    const agency = await prisma.agency.update({
      where: { id: req.params.id },
      data: { status: 'SUSPENDED' },
    });
    res.json({ message: `${agency.name} a été suspendue.`, agency });
  } catch (err) { next(err); }
}

module.exports = {
  listAgencies, getAgency, updateMyAgency, getMyAgency,
  listAllAgencies, approveAgency, suspendAgency,
};
