const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../config/db');
const { signToken } = require('../utils/jwt');
const { normalizePhone, phoneLookupValues } = require('../utils/phone');
const countryService = require('../services/country.service');
const { notifyIndependentDriver } = require('../utils/notify.util');
const { getIo } = require('../services/ride/ride.events');
const { nextIndependentDriverCode } = require('../utils/professionalCode.util');
const { adminCountryFilter, canAdminCountry } = require('../middleware/auth');

// Raha Drive : candidature et compte des chauffeurs.
// Le compte est un IndependentDriver (même table que les chauffeurs du reste
// de Raha) : une fois validé, il reçoit les courses à la demande.

const fail = (status, message) => { const e = new Error(message); e.statusCode = status; return e; };
const DOC_KINDS = ['ID', 'LICENSE', 'REGISTRATION', 'INSURANCE', 'INSPECTION'];
const REQUIRED_DOCS = ['ID', 'LICENSE', 'REGISTRATION', 'INSURANCE']; // le contrôle technique est « si applicable »
const MAX_FILE = 2_500_000; // ≈ 1,8 Mo d'image une fois en base64

function newReference() {
  return `RD-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
}

function driverPayload(d) {
  return {
    id: d.id, professionalCode: d.professionalCode, status: d.status, countryId: d.countryId,
    firstName: d.firstName, lastName: d.lastName, phone: d.phone, email: d.email, photoUrl: d.photoUrl,
  };
}

function isDataUri(v) { return typeof v === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(v) && v.length <= MAX_FILE; }

function applicationView(a, driver) {
  const docs = (a.documents || []).map((d) => ({ id: d.id, kind: d.kind, status: d.status, rejectReason: d.rejectReason, uploadedAt: d.uploadedAt }));
  const docOf = (k) => docs.find((d) => d.kind === k);
  const submitted = ['SUBMITTED', 'IN_REVIEW', 'APPROVED', 'REJECTED'].includes(a.status);
  const reviewed = docs.length > 0 && REQUIRED_DOCS.every((k) => docOf(k)?.status === 'VALIDATED');
  const timeline = [
    { key: 'SUBMITTED', label: 'Demande soumise', state: submitted ? 'DONE' : 'PENDING', at: a.submittedAt },
    { key: 'DOCUMENTS', label: 'Vérification des documents', state: !submitted ? 'PENDING' : (reviewed || a.status === 'APPROVED') ? 'DONE' : 'CURRENT', hint: 'Cela peut prendre 1 à 3 jours' },
    { key: 'VALIDATION', label: 'Validation administrative', state: a.status === 'APPROVED' ? 'DONE' : (submitted && reviewed) ? 'CURRENT' : 'PENDING' },
    { key: 'ACTIVATION', label: 'Activation du compte', state: a.status === 'APPROVED' ? 'DONE' : 'PENDING' },
  ];
  return {
    id: a.id, reference: a.reference, status: a.status, step: a.step, program: a.program,
    birthDate: a.birthDate, address: a.address,
    vehicleOption: a.vehicleOption,
    vehicle: { type: a.vehicleType, brand: a.brand, model: a.model, year: a.year, plate: a.plate, color: a.color, seats: a.seats },
    acceptedTerms: a.acceptedTerms, submittedAt: a.submittedAt, reviewedAt: a.reviewedAt, rejectionReason: a.rejectionReason,
    documents: docs, requiredDocuments: REQUIRED_DOCS, timeline,
    driver: driver ? driverPayload(driver) : undefined,
  };
}

async function loadApplication(driverId) {
  const a = await prisma.driverApplication.findUnique({ where: { driverId }, include: { documents: { orderBy: { uploadedAt: 'asc' } } } });
  return a;
}

async function ensureApplication(driverId) {
  let a = await loadApplication(driverId);
  if (!a) {
    for (let i = 0; i < 5 && !a; i++) {
      try { a = await prisma.driverApplication.create({ data: { driverId, reference: newReference() }, include: { documents: true } }); } catch (e) { if (i === 4) throw e; }
    }
  }
  return a;
}

// POST /api/drive/register  { fullName, phone, email, birthDate, address, password, photo }
exports.register = async (req, res, next) => {
  try {
    const b = req.body || {};
    const fullName = String(b.fullName || '').trim().replace(/\s+/g, ' ');
    if (fullName.split(' ').length < 2) throw fail(400, 'Indiquez votre nom complet (prénom et nom).');
    if (!b.phone || !b.password) throw fail(400, 'Téléphone et mot de passe requis.');
    if (String(b.password).length < 6) throw fail(400, 'Le mot de passe doit contenir au moins 6 caractères.');
    const requested = b.countryId || b.country;
    const country = requested ? await countryService.getCountry(requested) : req.country;
    if (!country || !country.active) throw fail(400, "Ce pays n'est pas (encore) ouvert sur Raha");
    const phone = normalizePhone(b.phone, country.id);
    if (!phone) throw fail(400, `Numéro invalide. Utilisez le format international, ex : ${country.dialCode} …`);
    const existing = await prisma.independentDriver.findFirst({ where: { phone: { in: phoneLookupValues(b.phone, country.id) } } });
    if (existing) throw fail(409, 'Ce numéro est déjà utilisé. Connectez-vous.');
    const email = b.email ? String(b.email).trim().toLowerCase() : null;
    if (email) {
      if (!/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Adresse e-mail invalide.');
      if (await prisma.independentDriver.findUnique({ where: { email } })) throw fail(409, 'Cette adresse e-mail est déjà utilisée.');
    }
    const parts = fullName.split(' ');
    const firstName = parts.shift();
    const lastName = parts.join(' ');
    const birth = b.birthDate ? new Date(b.birthDate) : null;
    if (birth && (Number.isNaN(birth.getTime()) || birth > new Date(Date.now() - 18 * 365.25 * 86400000))) throw fail(400, 'Vous devez avoir 18 ans minimum.');
    const driver = await prisma.independentDriver.create({
      data: {
        firstName, lastName, phone, email, passwordHash: await bcrypt.hash(String(b.password), 10),
        countryId: country.id, status: 'PENDING',
        photoUrl: isDataUri(b.photo) ? b.photo : null,
        zones: b.address ? [String(b.address).slice(0, 120)] : [],
        application: { create: { reference: newReference(), program: b.program === 'ELLES' ? 'ELLES' : 'DRIVE', birthDate: birth, address: b.address ? String(b.address).slice(0, 200) : null, step: 2 } },
      },
      include: { application: { include: { documents: true } } },
    });
    const token = signToken({ id: driver.id, role: 'INDEPENDENT_DRIVER', countryId: driver.countryId });
    res.status(201).json({ token, driver: driverPayload(driver), application: applicationView(driver.application) });
  } catch (err) { next(err); }
};

// POST /api/drive/login  { identifier (téléphone ou RAHA-CH-…), password }
exports.login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) throw fail(400, 'Identifiant et mot de passe requis');
    const value = String(identifier).trim();
    const driver = await prisma.independentDriver.findFirst({
      where: { OR: [{ phone: { in: phoneLookupValues(value, req.countryId) } }, { professionalCode: value.toUpperCase() }, { email: value.toLowerCase() }] },
    });
    if (!driver || driver.isDemo || !(await bcrypt.compare(String(password), driver.passwordHash))) throw fail(401, 'Identifiants incorrects');
    if (driver.status === 'SUSPENDED') throw fail(403, 'Votre compte a été suspendu par la plateforme');
    const token = signToken({ id: driver.id, role: 'INDEPENDENT_DRIVER', countryId: driver.countryId });
    const application = await ensureApplication(driver.id);
    res.json({ token, driver: driverPayload(driver), application: applicationView(application) });
  } catch (err) { next(err); }
};

// GET /api/drive/application
exports.getApplication = async (req, res, next) => {
  try {
    const driver = await prisma.independentDriver.findUnique({ where: { id: req.auth.id } });
    if (!driver) throw fail(404, 'Compte introuvable');
    const a = await ensureApplication(driver.id);
    res.json(applicationView(a, driver));
  } catch (err) { next(err); }
};

// PUT /api/drive/application  { personal?, vehicle?, step?, acceptedTerms? }
exports.saveApplication = async (req, res, next) => {
  try {
    const a = await ensureApplication(req.auth.id);
    if (['APPROVED'].includes(a.status)) throw fail(400, 'Votre dossier est déjà validé.');
    const b = req.body || {};
    const data = {};
    const driverData = {};
    if (b.personal) {
      const p = b.personal;
      if (p.fullName) {
        const parts = String(p.fullName).trim().replace(/\s+/g, ' ').split(' ');
        if (parts.length < 2) throw fail(400, 'Indiquez votre nom complet.');
        driverData.firstName = parts.shift(); driverData.lastName = parts.join(' ');
      }
      if (p.email !== undefined) {
        const email = p.email ? String(p.email).trim().toLowerCase() : null;
        if (email && !/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Adresse e-mail invalide.');
        driverData.email = email;
      }
      if (p.photo !== undefined && isDataUri(p.photo)) driverData.photoUrl = p.photo;
      if (p.birthDate) { const d = new Date(p.birthDate); if (!Number.isNaN(d.getTime())) data.birthDate = d; }
      if (p.address !== undefined) data.address = p.address ? String(p.address).slice(0, 200) : null;
    }
    if (b.vehicle) {
      const v = b.vehicle;
      if (v.type) data.vehicleType = v.type === 'TAXI' ? 'TAXI' : 'VOITURE';
      if (v.brand !== undefined) data.brand = String(v.brand || '').trim().slice(0, 40) || null;
      if (v.model !== undefined) data.model = String(v.model || '').trim().slice(0, 40) || null;
      if (v.year !== undefined) { const y = parseInt(v.year, 10); data.year = y >= 1990 && y <= new Date().getFullYear() + 1 ? y : null; }
      if (v.plate !== undefined) data.plate = String(v.plate || '').trim().toUpperCase().slice(0, 20) || null;
      if (v.color !== undefined) data.color = String(v.color || '').trim().slice(0, 30) || null;
      if (v.seats !== undefined) data.seats = Math.min(8, Math.max(2, parseInt(v.seats, 10) || 4));
    }
    if (b.acceptedTerms !== undefined) data.acceptedTerms = !!b.acceptedTerms;
    if (b.step) data.step = Math.min(6, Math.max(1, parseInt(b.step, 10) || 1));
    if (a.status === 'REJECTED') data.status = 'DRAFT';
    if (Object.keys(driverData).length) await prisma.independentDriver.update({ where: { id: req.auth.id }, data: driverData });
    const updated = await prisma.driverApplication.update({ where: { id: a.id }, data, include: { documents: true } });
    const driver = await prisma.independentDriver.findUnique({ where: { id: req.auth.id } });
    res.json(applicationView(updated, driver));
  } catch (err) { next(err); }
};

// PUT /api/drive/application/documents/:kind  { file }
exports.uploadDocument = async (req, res, next) => {
  try {
    const kind = String(req.params.kind || '').toUpperCase();
    if (!DOC_KINDS.includes(kind)) throw fail(400, 'Type de document inconnu');
    if (!isDataUri(req.body?.file)) throw fail(400, 'Image invalide ou trop lourde (2 Mo maximum).');
    const a = await ensureApplication(req.auth.id);
    if (a.status === 'APPROVED') throw fail(400, 'Votre dossier est déjà validé.');
    await prisma.driverDocument.upsert({
      where: { applicationId_kind: { applicationId: a.id, kind } },
      create: { applicationId: a.id, kind, fileData: req.body.file },
      update: { fileData: req.body.file, status: 'RECEIVED', rejectReason: null, reviewedAt: null, uploadedAt: new Date() },
    });
    // Dossier déjà envoyé dont un document a été refusé : le remplacement le remet en vérification
    if (a.submittedAt && a.status === 'DRAFT') {
      await prisma.driverDocument.updateMany({ where: { applicationId: a.id, status: 'RECEIVED' }, data: { status: 'REVIEWING' } });
      await prisma.driverApplication.update({ where: { id: a.id }, data: { status: 'SUBMITTED' } });
    }
    const fresh = await loadApplication(req.auth.id);
    res.json(applicationView(fresh));
  } catch (err) { next(err); }
};

// POST /api/drive/application/submit
exports.submit = async (req, res, next) => {
  try {
    const driver = await prisma.independentDriver.findUnique({ where: { id: req.auth.id } });
    const a = await ensureApplication(req.auth.id);
    if (['SUBMITTED', 'IN_REVIEW', 'APPROVED'].includes(a.status)) return res.json(applicationView(a, driver));
    const missing = [];
    if (!a.birthDate) missing.push('date de naissance');
    if (!a.address) missing.push('adresse');
    if (!a.brand || !a.model || !a.plate || !a.year) missing.push('informations du véhicule');
    const have = new Set(a.documents.map((d) => d.kind));
    const missingDocs = REQUIRED_DOCS.filter((k) => !have.has(k));
    if (missingDocs.length) missing.push('documents');
    if (!a.acceptedTerms) missing.push("acceptation des conditions d'utilisation");
    if (missing.length) throw fail(400, `Dossier incomplet : ${missing.join(', ')}.`);

    const dupe = await prisma.vehicle.findUnique({ where: { plateNumber: a.plate } });
    if (dupe && dupe.independentDriverId !== driver.id) throw fail(409, "Cette immatriculation est déjà enregistrée sur Raha.");
    let vehicleId = a.vehicleId;
    const vdata = {
      type: a.vehicleType, brand: a.brand, model: a.model, plateNumber: a.plate, seatCapacity: a.seats, year: a.year,
      description: a.color ? `Couleur : ${a.color}` : null, countryId: driver.countryId, basePrice: 0, currency: (await countryService.getCountry(driver.countryId))?.currency || 'KMF', status: 'ACTIVE',
    };
    if (dupe) { vehicleId = dupe.id; await prisma.vehicle.update({ where: { id: dupe.id }, data: vdata }); }
    else if (vehicleId) await prisma.vehicle.update({ where: { id: vehicleId }, data: vdata }).catch(() => { vehicleId = null; });
    if (!vehicleId) vehicleId = (await prisma.vehicle.create({ data: { ...vdata, independentDriverId: driver.id } })).id;

    await prisma.driverDocument.updateMany({ where: { applicationId: a.id, status: 'RECEIVED' }, data: { status: 'REVIEWING' } });
    const updated = await prisma.driverApplication.update({
      where: { id: a.id }, data: { status: 'SUBMITTED', submittedAt: new Date(), vehicleId, step: 6, rejectionReason: null }, include: { documents: true },
    });
    notifyIndependentDriver(getIo(), { independentDriverId: driver.id, title: 'Demande envoyée', body: `Votre dossier ${updated.reference} est en cours de vérification (24 à 72 h).` }).catch(() => {});
    res.json(applicationView(updated, driver));
  } catch (err) { next(err); }
};

// GET /api/drive/me : accueil du chauffeur
exports.me = async (req, res, next) => {
  try {
    const d = await prisma.independentDriver.findUnique({ where: { id: req.auth.id }, include: { country: true } });
    if (!d) throw fail(404, 'Compte introuvable');
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const [today, unread] = await Promise.all([
      prisma.ride.findMany({ where: { independentDriverId: d.id, status: 'COMPLETED', completedAt: { gte: startOfDay } }, select: { finalPrice: true } }),
      prisma.notification.count({ where: { independentDriverId: d.id, read: false } }),
    ]);
    res.json({
      driver: driverPayload(d), currency: d.country.currency, currencyDecimals: d.country.currencyDecimals,
      ratingAvg: Math.round(d.ratingAvg * 10) / 10, ratingCount: d.ratingCount,
      todayRides: today.length, todayGross: today.reduce((s, r) => s + (r.finalPrice || 0), 0), unreadNotifications: unread,
    });
  } catch (err) { next(err); }
};

// ---------------- Équipe Raha (SUPER_ADMIN) ----------------

// GET /api/drive/admin/applications?status=TO_REVIEW|ALL|DRAFT|SUBMITTED|APPROVED|REJECTED&q=
exports.adminList = async (req, res, next) => {
  try {
    const countryId = adminCountryFilter(req);
    const st = String(req.query.status || 'TO_REVIEW');
    const q = String(req.query.q || '').trim();
    const where = {};
    if (st === 'TO_REVIEW') where.status = { in: ['SUBMITTED', 'IN_REVIEW'] };
    else if (st !== 'ALL') where.status = st;
    const driverWhere = { ...(countryId ? { countryId } : {}) };
    if (q) driverWhere.OR = [
      { firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q } }, { email: { contains: q, mode: 'insensitive' } }, { professionalCode: { contains: q, mode: 'insensitive' } },
    ];
    if (Object.keys(driverWhere).length) where.driver = driverWhere;
    const rows = await prisma.driverApplication.findMany({
      where, orderBy: [{ submittedAt: 'asc' }, { createdAt: 'desc' }], take: 300,
      include: {
        driver: { select: { id: true, firstName: true, lastName: true, phone: true, email: true, countryId: true, photoUrl: true, status: true, professionalCode: true, createdAt: true, ratingAvg: true, ratingCount: true } },
        documents: { select: { id: true, kind: true, status: true, rejectReason: true, uploadedAt: true } },
      },
    });
    res.json(rows);
  } catch (err) { next(err); }
};

// GET /api/drive/admin/stats : chiffres clés Raha Drive et Raha (clients)
exports.adminStats = async (req, res, next) => {
  try {
    const countryId = adminCountryFilter(req);
    const dw = countryId ? { driver: { countryId } } : {};
    const group = await prisma.driverApplication.groupBy({ by: ['status'], _count: { _all: true }, where: dw });
    const byStatus = Object.fromEntries(group.map((g) => [g.status, g._count._all]));
    const real = { isDemo: false, ...(countryId ? { countryId } : {}) };
    const onlinePresence = await prisma.driverPresence.findMany({ where: { online: true, ...(countryId ? { countryId } : {}) }, select: { independentDriverId: true } });
    const onlineIds = onlinePresence.map((p) => p.independentDriverId).filter(Boolean);
    const [drivers, approved, online, users, rides, completed, demoDrivers] = await Promise.all([
      prisma.independentDriver.count({ where: real }),
      prisma.independentDriver.count({ where: { ...real, status: 'APPROVED' } }),
      onlineIds.length ? prisma.independentDriver.count({ where: { ...real, id: { in: onlineIds } } }) : 0,
      prisma.user.count({ where: countryId ? { countryId } : {} }),
      prisma.ride.count({ where: countryId ? { countryId } : {} }),
      prisma.ride.count({ where: { status: 'COMPLETED', ...(countryId ? { countryId } : {}) } }),
      prisma.independentDriver.count({ where: { isDemo: true, ...(countryId ? { countryId } : {}) } }),
    ]);
    res.json({
      applications: { total: Object.values(byStatus).reduce((a, b) => a + b, 0), draft: byStatus.DRAFT || 0, toReview: (byStatus.SUBMITTED || 0) + (byStatus.IN_REVIEW || 0), approved: byStatus.APPROVED || 0, rejected: byStatus.REJECTED || 0 },
      drivers: { total: drivers, approved, online, demo: demoDrivers },
      clients: { users }, rides: { total: rides, completed },
    });
  } catch (err) { next(err); }
};

// GET /api/drive/admin/documents/:id : image du document
exports.adminDocument = async (req, res, next) => {
  try {
    const doc = await prisma.driverDocument.findUnique({ where: { id: req.params.id }, include: { application: { include: { driver: true } } } });
    if (!doc || !canAdminCountry(req.auth, doc.application.driver.countryId)) throw fail(404, 'Document introuvable');
    res.json({ id: doc.id, kind: doc.kind, status: doc.status, fileData: doc.fileData });
  } catch (err) { next(err); }
};

// PATCH /api/drive/admin/documents/:id  { status: VALIDATED | REJECTED, reason? }
exports.adminReviewDocument = async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['VALIDATED', 'REJECTED'].includes(status)) throw fail(400, 'status invalide');
    const doc = await prisma.driverDocument.findUnique({ where: { id: req.params.id }, include: { application: { include: { driver: true } } } });
    if (!doc || !canAdminCountry(req.auth, doc.application.driver.countryId)) throw fail(404, 'Document introuvable');
    const reason = status === 'REJECTED' ? String(req.body?.reason || 'Document illisible ou non conforme').slice(0, 200) : null;
    await prisma.driverDocument.update({ where: { id: doc.id }, data: { status, rejectReason: reason, reviewedAt: new Date() } });
    await prisma.driverApplication.update({ where: { id: doc.applicationId }, data: { status: status === 'REJECTED' ? 'DRAFT' : 'IN_REVIEW' } });
    if (status === 'REJECTED') {
      notifyIndependentDriver(getIo(), { independentDriverId: doc.application.driverId, title: 'Document refusé', body: `Votre document « ${doc.kind} » a été refusé : ${reason}. Vous pouvez le remplacer.` }).catch(() => {});
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
};

// POST /api/drive/admin/applications/:id/approve
exports.adminApprove = async (req, res, next) => {
  try {
    const a = await prisma.driverApplication.findUnique({ where: { id: req.params.id }, include: { driver: true, documents: true } });
    if (!a || !canAdminCountry(req.auth, a.driver.countryId)) throw fail(404, 'Dossier introuvable');
    const bad = a.documents.filter((d) => REQUIRED_DOCS.includes(d.kind) && d.status === 'REJECTED');
    if (bad.length) throw fail(400, 'Un document est refusé : attendez son remplacement.');
    const code = a.driver.professionalCode || await nextIndependentDriverCode();
    await prisma.independentDriver.update({ where: { id: a.driverId }, data: { status: 'APPROVED', professionalCode: code } });
    await prisma.driverDocument.updateMany({ where: { applicationId: a.id }, data: { status: 'VALIDATED', reviewedAt: new Date() } });
    await prisma.driverApplication.update({ where: { id: a.id }, data: { status: 'APPROVED', reviewedAt: new Date() } });
    notifyIndependentDriver(getIo(), { independentDriverId: a.driverId, title: 'Compte activé', body: `Félicitations ! Votre identifiant Raha Drive : ${code}. Vous pouvez recevoir des courses.` }).catch(() => {});
    res.json({ ok: true, professionalCode: code });
  } catch (err) { next(err); }
};

// POST /api/drive/admin/applications/:id/reject  { reason }
exports.adminReject = async (req, res, next) => {
  try {
    const a = await prisma.driverApplication.findUnique({ where: { id: req.params.id }, include: { driver: true } });
    if (!a || !canAdminCountry(req.auth, a.driver.countryId)) throw fail(404, 'Dossier introuvable');
    const reason = String(req.body?.reason || 'Dossier non conforme').slice(0, 300);
    await prisma.driverApplication.update({ where: { id: a.id }, data: { status: 'REJECTED', rejectionReason: reason, reviewedAt: new Date() } });
    notifyIndependentDriver(getIo(), { independentDriverId: a.driverId, title: 'Dossier refusé', body: reason }).catch(() => {});
    res.json({ ok: true });
  } catch (err) { next(err); }
};
