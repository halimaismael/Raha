const prisma = require('../config/db');
const { adminCountryFilter } = require('../middleware/auth');

// GET /api/super-admin/stats — vue d'ensemble pour la page d'accueil du
// tableau de bord "Agence Raha" : à retenir en un coup d'œil, combien de
// monde utilise la plateforme et ce qui attend une action de l'équipe Raha.
async function getStats(req, res, next) {
  try {
    // Admin pays : chiffres de son pays ; admin global : tous les pays ou ?country=XX
    const countryId = adminCountryFilter(req);
    const c = countryId ? { countryId } : {};
    const [
      usersCount,
      agenciesApproved,
      agenciesPending,
      independentApproved,
      independentPending,
      mwanaPending,
      mwanaTotal,
    ] = await Promise.all([
      prisma.user.count({ where: c }),
      prisma.agency.count({ where: { status: 'APPROVED', ...c } }),
      prisma.agency.count({ where: { status: 'PENDING', ...c } }),
      prisma.independentDriver.count({ where: { status: 'APPROVED', ...c } }),
      prisma.independentDriver.count({ where: { status: 'PENDING', ...c } }),
      prisma.mwanaRequest.count({ where: { status: 'PENDING', ...c } }),
      prisma.mwanaRequest.count({ where: c }),
    ]);
    // Revenus par devise (jamais additionnés entre devises différentes)
    const revenue = await prisma.booking.groupBy({
      by: ['countryId', 'currency'],
      where: { paymentStatus: 'PAID', ...c },
      _sum: { totalPrice: true },
      _count: true,
    });
    res.json({
      users: { total: usersCount },
      agencies: { approved: agenciesApproved, pending: agenciesPending },
      independentDrivers: { approved: independentApproved, pending: independentPending },
      mwanaRequests: { pending: mwanaPending, total: mwanaTotal },
      countryId: countryId || null,
      revenue: revenue.map((r) => ({ countryId: r.countryId, currency: r.currency, amount: r._sum.totalPrice || 0, bookings: r._count })),
    });
  } catch (err) { next(err); }
}

// GET /api/super-admin/users — liste des usagers inscrits (compte + activité
// de base). Limité aux 500 plus récents pour rester léger ; à paginer plus
// tard si la base grandit beaucoup.
async function listUsers(req, res, next) {
  try {
    const countryId = adminCountryFilter(req);
    const users = await prisma.user.findMany({
      where: countryId ? { countryId } : {},
      select: {
        id: true, firstName: true, lastName: true, phone: true, email: true, countryId: true, createdAt: true,
        _count: { select: { bookings: true, mwanaRequests: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json(users);
  } catch (err) { next(err); }
}

module.exports = { getStats, listUsers };
