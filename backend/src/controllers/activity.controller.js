const prisma = require('../config/db');
const crypto = require('crypto');

// Activité de l'usager (onglet « Activité » de l'app) : trajets, commandes,
// courses moto et colis, avec le détail complet de chacune.

function ref() {
  return 'RAHA-AC-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

function view(a) {
  return {
    id: a.id,
    reference: a.reference,
    kind: a.kind,
    title: a.title,
    subtitle: a.subtitle,
    priceMinor: a.priceMinor,
    currency: a.currency,
    itemCount: a.itemCount,
    status: a.status,
    occurredAt: a.occurredAt,
    details: a.details,
    isDemo: a.isDemo,
  };
}

// GET /api/activities/mine
exports.listMine = async (req, res, next) => {
  try {
    const rows = await prisma.userActivity.findMany({
      where: { userId: req.auth.id },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });
    res.json(rows.map(view));
  } catch (err) { next(err); }
};

// GET /api/activities/:id
exports.getOne = async (req, res, next) => {
  try {
    const row = await prisma.userActivity.findFirst({ where: { id: req.params.id, userId: req.auth.id } });
    if (!row) return res.status(404).json({ message: 'Activité introuvable' });
    res.json(view(row));
  } catch (err) { next(err); }
};

// Date « aujourd'hui − daysAgo jours, à hh:mm HEURE LOCALE du pays » (fuseau IANA),
// convertie en UTC pour la base : l'usager voit bien 16:41 chez lui.
function at(daysAgo, hour, minute, timeZone) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  const guess = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute, 0));
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(guess).reduce((o, p) => ({ ...o, [p.type]: p.value }), {});
    const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
    return new Date(guess.getTime() - (asLocal - guess.getTime()));
  } catch {
    return guess;
  }
}

// Exemples d'activités (réellement enregistrés en base, marqués isDemo)
function demoActivities(userId, countryId, tz) {
  const base = { userId, countryId, currency: 'EUR', isDemo: true };
  return [
    {
      ...base, reference: ref(), kind: 'RIDE', title: '12 Trav. de la Pivolière', subtitle: 'Course Raha Confort',
      priceMinor: 760, status: 'COMPLETED', occurredAt: at(0, 16, 41, tz),
      details: {
        pickup: 'Place du Marché', dropoff: '12 Trav. de la Pivolière',
        distanceKm: 6.2, durationMin: 14,
        vehicle: 'Renault Clio · AB-123-CD', driver: { name: 'Karim B.', rating: 4.9, trips: 1280 },
        payment: 'Carte •••• 4242',
        lines: [
          { label: 'Prise en charge', amountMinor: 200 },
          { label: 'Distance (6,2 km)', amountMinor: 460 },
          { label: 'Frais de service', amountMinor: 100 },
        ],
        timeline: [
          { label: 'Course demandée', time: '16:24' },
          { label: 'Chauffeur arrivé', time: '16:31' },
          { label: 'Course terminée', time: '16:55' },
        ],
      },
    },
    {
      ...base, reference: ref(), kind: 'ORDER', title: 'Chicken Spot', subtitle: 'Commande de repas',
      priceMinor: 840, itemCount: 1, status: 'ONGOING', occurredAt: at(0, 23, 5, tz),
      details: {
        restaurant: 'Chicken Spot', address: '8 Rue des Lilas',
        items: [{ name: 'Menu Chicken Burger', qty: 1, amountMinor: 690 }],
        lines: [{ label: 'Menu Chicken Burger ×1', amountMinor: 690 }, { label: 'Frais de livraison', amountMinor: 150 }],
        eta: '15 – 25 min', payment: 'Carte •••• 4242',
        courier: { name: 'Samir A.', rating: 4.8 },
        timeline: [
          { label: 'Commande confirmée', time: '23:05' },
          { label: 'En préparation', time: '23:09' },
          { label: 'En route vers vous', time: null },
        ],
      },
    },
    {
      ...base, reference: ref(), kind: 'MOTO', title: 'Centre-ville', subtitle: 'Course moto',
      priceMinor: 250, status: 'COMPLETED', occurredAt: at(1, 14, 20, tz),
      details: {
        pickup: 'Gare routière', dropoff: 'Centre-ville', distanceKm: 3.1, durationMin: 8,
        vehicle: 'Moto Yamaha · MT-482', driver: { name: 'Yanis M.', rating: 4.7, trips: 640 },
        payment: 'Espèces',
        lines: [{ label: 'Prise en charge', amountMinor: 150 }, { label: 'Distance (3,1 km)', amountMinor: 100 }],
        timeline: [{ label: 'Course demandée', time: '14:20' }, { label: 'Course terminée', time: '14:31' }],
      },
    },
    {
      ...base, reference: ref(), kind: 'PARCEL', title: 'Livraison de colis', subtitle: 'Raha Express',
      priceMinor: 320, status: 'DELIVERED', occurredAt: at(2, 12, 15, tz),
      details: {
        pickup: '3 Avenue de la Gare', dropoff: '27 Rue des Écoles',
        parcel: 'Carton moyen · 2 kg', recipient: 'Amina S.', tracking: 'RX-48213907',
        payment: 'Carte •••• 4242',
        lines: [{ label: 'Livraison express', amountMinor: 220 }, { label: 'Frais de service', amountMinor: 100 }],
        timeline: [
          { label: 'Colis récupéré', time: '12:15' },
          { label: 'En transit', time: '12:32' },
          { label: 'Livré à Amina S.', time: '12:58' },
        ],
      },
    },
  ];
}

// POST /api/activities/demo : crée les exemples si l'usager n'a encore aucune activité
exports.createDemo = async (req, res, next) => {
  try {
    const count = await prisma.userActivity.count({ where: { userId: req.auth.id } });
    if (count === 0) {
      const user = await prisma.user.findUnique({ where: { id: req.auth.id }, select: { countryId: true, country: { select: { timezone: true } } } });
      await prisma.userActivity.createMany({
        data: demoActivities(req.auth.id, user?.countryId || 'KM', user?.country?.timezone || 'UTC'),
      });
    }
    const rows = await prisma.userActivity.findMany({ where: { userId: req.auth.id }, orderBy: { occurredAt: 'desc' }, take: 100 });
    res.json(rows.map(view));
  } catch (err) { next(err); }
};
