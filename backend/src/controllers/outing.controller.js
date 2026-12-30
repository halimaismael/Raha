const crypto = require('crypto');
const prisma = require('../config/db');
const { haversineKm, isValidPoint } = require('../services/ride/geo');
const { zonesForCountry } = require('../services/outing/zones');
const { notifyUser } = require('../utils/notify.util');
const { getIo } = require('../services/ride/ride.events');

const KINDS = ['BIKE', 'MOTO'];
const fail = (status, message) => { const e = new Error(message); e.statusCode = status; return e; };
const round1 = (n) => Math.round(n * 10) / 10;

async function me(req) {
  const user = await prisma.user.findUnique({ where: { id: req.auth.id }, select: { id: true, firstName: true, lastName: true, countryId: true } });
  if (!user) throw fail(401, 'Compte introuvable');
  return user;
}

async function countryOf(id) {
  const c = await prisma.country.findUnique({ where: { id: id || 'KM' }, include: { cities: { where: { active: true } } } });
  if (!c) throw fail(404, 'Pays introuvable');
  return c;
}

function memberView(m, selfId, reveal) {
  const base = { id: m.id, name: m.name, distanceKm: round1(m.distanceKm), isMe: !!selfId && m.userId === selfId };
  if (reveal && m.lastLat != null) {
    base.lat = m.lastLat; base.lng = m.lastLng; base.lastAt = m.lastAt;
  }
  return base;
}

function outingView(o, selfId) {
  const members = o.members || [];
  const isMember = !!selfId && members.some((m) => m.userId === selfId);
  // Positions : visibles uniquement par les membres de la sortie (vie privée)
  return {
    id: o.id, title: o.title, kind: o.kind, mode: o.mode, status: o.status, isPublic: o.isPublic,
    zoneKey: o.zoneKey, zoneName: o.zoneName, zoneLat: o.zoneLat, zoneLng: o.zoneLng,
    startsAt: o.startsAt, startedAt: o.startedAt, finishedAt: o.finishedAt,
    hostName: o.hostName, isHost: !!selfId && o.hostId === selfId,
    inviteCode: isMember ? o.inviteCode : undefined,
    maxMembers: o.maxMembers, memberCount: members.length, isMember, isDemo: o.isDemo,
    totalKm: round1(members.reduce((s, m) => s + m.distanceKm, 0)),
    members: members.map((m) => memberView(m, selfId, isMember)),
  };
}

const include = { members: { orderBy: { joinedAt: 'asc' } } };

// GET /api/outings/zones?kind=
exports.zones = async (req, res, next) => {
  try {
    const user = await me(req);
    const country = await countryOf(req.query.countryId || user.countryId);
    const zones = zonesForCountry(country);
    const active = await prisma.outing.groupBy({
      by: ['zoneKey'], _count: { _all: true },
      where: { countryId: country.id, status: { in: ['ACTIVE', 'PLANNED'] }, kind: KINDS.includes(req.query.kind) ? req.query.kind : undefined },
    });
    const counts = Object.fromEntries(active.map((a) => [a.zoneKey, a._count._all]));
    res.json({ currency: country.currency, decimals: country.currencyDecimals, zones: zones.map((z) => ({ ...z, outings: counts[z.key] || 0 })) });
  } catch (err) { next(err); }
};

// GET /api/outings/vehicles?kind=&zoneKey=
exports.vehicles = async (req, res, next) => {
  try {
    const user = await me(req);
    const country = await countryOf(req.query.countryId || user.countryId);
    const zone = zonesForCountry(country).find((z) => z.key === req.query.zoneKey);
    if (!zone) throw fail(400, 'Zone inconnue');
    const kind = KINDS.includes(req.query.kind) ? req.query.kind : 'BIKE';
    const rows = await prisma.rentalVehicle.findMany({ where: { countryId: country.id, cityId: zone.cityId, kind, available: true } });
    const list = rows
      .map((v) => ({ id: v.id, name: v.name, kind: v.kind, helmet: v.helmet, pricePerHourMinor: v.pricePerHourMinor, lat: v.lat, lng: v.lng, distanceKm: round1(haversineKm(zone.lat, zone.lng, v.lat, v.lng)) }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    res.json({ currency: country.currency, decimals: country.currencyDecimals, vehicles: list });
  } catch (err) { next(err); }
};

// GET /api/outings/open?kind=&zoneKey=  : sorties de groupe ouvertes, à rejoindre
exports.open = async (req, res, next) => {
  try {
    const user = await me(req);
    const country = await countryOf(req.query.countryId || user.countryId);
    const where = { countryId: country.id, mode: 'GROUP', isPublic: true, status: { in: ['ACTIVE', 'PLANNED'] } };
    if (KINDS.includes(req.query.kind)) where.kind = req.query.kind;
    if (req.query.zoneKey) where.zoneKey = String(req.query.zoneKey);
    else if (req.query.cityId) where.cityId = String(req.query.cityId);
    const rows = await prisma.outing.findMany({ where, include, orderBy: { startsAt: 'asc' }, take: 40 });
    res.json(rows.map((o) => outingView(o, user.id)));
  } catch (err) { next(err); }
};

// GET /api/outings/mine : mes sorties + statistiques de kilomètres
exports.mine = async (req, res, next) => {
  try {
    const user = await me(req);
    const rows = await prisma.outing.findMany({
      where: { members: { some: { userId: user.id } } }, include, orderBy: { createdAt: 'desc' }, take: 60,
    });
    const stats = { totalKm: 0, outings: 0, bikeKm: 0, motoKm: 0 };
    for (const o of rows) {
      const m = o.members.find((x) => x.userId === user.id);
      if (!m) continue;
      stats.totalKm += m.distanceKm;
      if (o.kind === 'BIKE') stats.bikeKm += m.distanceKm; else stats.motoKm += m.distanceKm;
      if (o.status === 'DONE' || o.status === 'ACTIVE') stats.outings++;
    }
    for (const k of Object.keys(stats)) if (k.endsWith('Km')) stats[k] = round1(stats[k]);
    res.json({ stats, outings: rows.map((o) => outingView(o, user.id)) });
  } catch (err) { next(err); }
};

async function rentFor(tx, country, userVehicleId, kind, cityId, hours) {
  if (!userVehicleId) return { vehicleId: null, vehicleName: null, priceMinor: 0 };
  const v = await tx.rentalVehicle.findUnique({ where: { id: String(userVehicleId) } });
  if (!v || v.kind !== kind || v.countryId !== country.id || v.cityId !== cityId) throw fail(400, 'Véhicule inconnu');
  const taken = await tx.rentalVehicle.updateMany({ where: { id: v.id, available: true }, data: { available: false } });
  if (taken.count === 0) throw fail(409, 'Ce véhicule vient d\'être pris, choisissez-en un autre.');
  return { vehicleId: v.id, vehicleName: v.name, priceMinor: v.pricePerHourMinor * hours };
}

// POST /api/outings
exports.create = async (req, res, next) => {
  try {
    const user = await me(req);
    const country = await countryOf(user.countryId);
    const b = req.body || {};
    const kind = String(b.kind || '').toUpperCase();
    if (!KINDS.includes(kind)) throw fail(400, 'Type de sortie invalide');
    const mode = b.mode === 'SOLO' ? 'SOLO' : 'GROUP';
    const zone = zonesForCountry(country).find((z) => z.key === b.zoneKey);
    if (!zone) throw fail(400, 'Choisissez une zone');
    const hours = Math.min(8, Math.max(1, parseInt(b.hours, 10) || 1));
    let startsAt = b.startsAt ? new Date(b.startsAt) : new Date();
    if (Number.isNaN(startsAt.getTime())) throw fail(400, 'Date invalide');
    if (startsAt.getTime() < Date.now()) startsAt = new Date();
    if (startsAt.getTime() > Date.now() + 30 * 86400000) throw fail(400, 'Date trop lointaine');
    const hostName = `${user.firstName} ${user.lastName.charAt(0)}.`;
    const title = String(b.title || '').trim().slice(0, 60) || (kind === 'BIKE' ? 'Sortie vélo' : 'Sortie moto');

    const outing = await prisma.$transaction(async (tx) => {
      const r = await rentFor(tx, country, b.vehicleId, kind, zone.cityId, hours);
      return tx.outing.create({
        data: {
          hostId: user.id, hostName, countryId: country.id, cityId: zone.cityId, zoneKey: zone.key, zoneName: zone.name,
          zoneLat: zone.lat, zoneLng: zone.lng, kind, mode, title, startsAt, hours,
          isPublic: mode === 'GROUP' && b.isPublic !== false,
          vehicleId: r.vehicleId, vehicleName: r.vehicleName, priceMinor: r.priceMinor, currency: country.currency,
          inviteCode: 'RAHA-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
          maxMembers: mode === 'SOLO' ? 1 : Math.min(30, Math.max(2, parseInt(b.maxMembers, 10) || 10)),
          members: { create: [{ userId: user.id, name: hostName, vehicleId: r.vehicleId, vehicleName: r.vehicleName, priceMinor: r.priceMinor }] },
        },
        include,
      });
    });
    notifyUser(getIo(), {
      userId: user.id,
      title: mode === 'GROUP' ? 'Sortie de groupe créée' : 'Sortie réservée',
      body: `${title} · ${zone.name}${outing.vehicleName ? ` · ${outing.vehicleName}` : ''}.${mode === 'GROUP' ? ` Code d'invitation : ${outing.inviteCode}` : ''}`,
    }).catch(() => {});
    res.status(201).json(outingView(outing, user.id));
  } catch (err) { next(err); }
};

async function findOuting(idOrCode) {
  const o = await prisma.outing.findFirst({ where: { OR: [{ id: String(idOrCode) }, { inviteCode: String(idOrCode).toUpperCase() }] }, include });
  if (!o) throw fail(404, 'Sortie introuvable');
  return o;
}

// GET /api/outings/:id (id ou code d'invitation)
exports.getOne = async (req, res, next) => {
  try {
    const user = await me(req);
    res.json(outingView(await findOuting(req.params.id), user.id));
  } catch (err) { next(err); }
};

// POST /api/outings/:id/join  { vehicleId?, hours? }
exports.join = async (req, res, next) => {
  try {
    const user = await me(req);
    const country = await countryOf(user.countryId);
    const o = await findOuting(req.params.id);
    if (o.mode !== 'GROUP') throw fail(400, 'Cette sortie est individuelle');
    if (o.status === 'DONE' || o.status === 'CANCELLED') throw fail(400, 'Cette sortie est terminée');
    if (o.members.some((m) => m.userId === user.id)) return res.json(outingView(o, user.id));
    if (o.members.length >= o.maxMembers) throw fail(409, 'Cette sortie est complète');
    if (!o.isPublic && String(req.params.id).toUpperCase() !== o.inviteCode) throw fail(403, 'Sortie privée : utilisez le code d\'invitation');
    const name = `${user.firstName} ${user.lastName.charAt(0)}.`;
    const hours = Math.min(8, Math.max(1, parseInt(req.body?.hours, 10) || o.hours));
    await prisma.$transaction(async (tx) => {
      const r = await rentFor(tx, country, req.body?.vehicleId, o.kind, o.cityId, hours);
      await tx.outingMember.create({ data: { outingId: o.id, userId: user.id, name, vehicleId: r.vehicleId, vehicleName: r.vehicleName, priceMinor: r.priceMinor } });
      await tx.outingMessage.create({ data: { outingId: o.id, authorName: 'Raha', text: `${name} a rejoint la sortie.` } });
    });
    if (o.hostId) notifyUser(getIo(), { userId: o.hostId, title: 'Nouveau participant', body: `${name} a rejoint « ${o.title} ».` }).catch(() => {});
    notifyUser(getIo(), { userId: user.id, title: 'Sortie rejointe', body: `Vous participez à « ${o.title} » · ${o.zoneName}.` }).catch(() => {});
    res.json(outingView(await findOuting(o.id), user.id));
  } catch (err) { next(err); }
};

async function mineIn(req) {
  const user = await me(req);
  const o = await findOuting(req.params.id);
  const m = o.members.find((x) => x.userId === user.id);
  if (!m) throw fail(403, 'Vous ne participez pas à cette sortie');
  return { user, o, m };
}

async function freeVehicles(o) {
  const ids = o.members.map((m) => m.vehicleId).filter(Boolean);
  if (ids.length) await prisma.rentalVehicle.updateMany({ where: { id: { in: ids } }, data: { available: true } });
}

// POST /api/outings/:id/start
exports.start = async (req, res, next) => {
  try {
    const { user, o } = await mineIn(req);
    if (o.hostId !== user.id && o.mode === 'GROUP') throw fail(403, 'Seul l\'organisateur peut démarrer le groupe');
    if (o.status === 'DONE' || o.status === 'CANCELLED') throw fail(400, 'Sortie terminée');
    if (o.status !== 'ACTIVE') {
      await prisma.outing.update({ where: { id: o.id }, data: { status: 'ACTIVE', startedAt: new Date() } });
      await prisma.outingMessage.create({ data: { outingId: o.id, authorName: 'Raha', text: 'La sortie a démarré. Bonne route !' } });
      for (const m of o.members) if (m.userId && m.userId !== user.id) notifyUser(getIo(), { userId: m.userId, title: 'La sortie démarre', body: `« ${o.title} » est en route.` }).catch(() => {});
    }
    res.json(outingView(await findOuting(o.id), user.id));
  } catch (err) { next(err); }
};

// POST /api/outings/:id/location { lat, lng }
exports.location = async (req, res, next) => {
  try {
    const { user, o, m } = await mineIn(req);
    const p = { lat: Number(req.body?.lat), lng: Number(req.body?.lng) };
    if (!isValidPoint(p)) throw fail(400, 'Position invalide');
    const now = new Date();
    let add = 0;
    if (o.status === 'ACTIVE' && m.lastLat != null && m.lastAt) {
      const d = haversineKm(m.lastLat, m.lastLng, p.lat, p.lng);
      const hrs = Math.max((now - m.lastAt) / 3600000, 1 / 3600);
      const maxSpeed = o.kind === 'MOTO' ? 140 : 60; // km/h : écarte les sauts GPS
      if (d >= 0.004 && d <= maxSpeed * hrs + 0.03) add = d;
    }
    await prisma.outingMember.update({ where: { id: m.id }, data: { lastLat: p.lat, lastLng: p.lng, lastAt: now, distanceKm: { increment: add } } });
    res.json(outingView(await findOuting(o.id), user.id));
  } catch (err) { next(err); }
};

// POST /api/outings/:id/finish  : termine MA participation (et la sortie si je suis l'organisateur ou seul)
exports.finish = async (req, res, next) => {
  try {
    const { user, o } = await mineIn(req);
    if (o.hostId === user.id || o.mode === 'SOLO') {
      await prisma.outing.update({ where: { id: o.id }, data: { status: 'DONE', finishedAt: new Date() } });
      await freeVehicles(o);
    } else {
      const m = o.members.find((x) => x.userId === user.id);
      if (m?.vehicleId) await prisma.rentalVehicle.update({ where: { id: m.vehicleId }, data: { available: true } }).catch(() => {});
    }
    const fresh = await findOuting(o.id);
    const mine = fresh.members.find((x) => x.userId === user.id);
    notifyUser(getIo(), { userId: user.id, title: 'Sortie terminée', body: `Bravo ! Vous avez parcouru ${round1(mine?.distanceKm || 0)} km.` }).catch(() => {});
    res.json(outingView(fresh, user.id));
  } catch (err) { next(err); }
};

// POST /api/outings/:id/cancel : annule (organisateur) ou quitte (participant)
exports.cancel = async (req, res, next) => {
  try {
    const { user, o, m } = await mineIn(req);
    if (o.status === 'DONE') throw fail(400, 'Sortie terminée');
    if (o.hostId === user.id) {
      await prisma.outing.update({ where: { id: o.id }, data: { status: 'CANCELLED', finishedAt: new Date() } });
      await freeVehicles(o);
      for (const x of o.members) if (x.userId && x.userId !== user.id) notifyUser(getIo(), { userId: x.userId, title: 'Sortie annulée', body: `« ${o.title} » a été annulée.` }).catch(() => {});
    } else {
      if (m.vehicleId) await prisma.rentalVehicle.update({ where: { id: m.vehicleId }, data: { available: true } }).catch(() => {});
      await prisma.outingMember.delete({ where: { id: m.id } });
      await prisma.outingMessage.create({ data: { outingId: o.id, authorName: 'Raha', text: `${m.name} a quitté la sortie.` } });
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
};

// GET /api/outings/:id/messages?after=ISO
exports.messages = async (req, res, next) => {
  try {
    const { o } = await mineIn(req);
    const after = req.query.after ? new Date(String(req.query.after)) : null;
    const rows = await prisma.outingMessage.findMany({
      where: { outingId: o.id, ...(after && !Number.isNaN(after.getTime()) ? { createdAt: { gt: after } } : {}) },
      orderBy: { createdAt: 'asc' }, take: 200,
    });
    res.json(rows.map((r) => ({ id: r.id, authorName: r.authorName, text: r.text, createdAt: r.createdAt, isMe: r.userId === req.auth.id, system: r.authorName === 'Raha' && !r.userId })));
  } catch (err) { next(err); }
};

// POST /api/outings/:id/messages { text }
exports.postMessage = async (req, res, next) => {
  try {
    const { user, o, m } = await mineIn(req);
    const text = String(req.body?.text || '').trim().slice(0, 500);
    if (!text) throw fail(400, 'Message vide');
    const row = await prisma.outingMessage.create({ data: { outingId: o.id, userId: user.id, authorName: m.name, text } });
    res.status(201).json({ id: row.id, authorName: row.authorName, text: row.text, createdAt: row.createdAt, isMe: true, system: false });
  } catch (err) { next(err); }
};
