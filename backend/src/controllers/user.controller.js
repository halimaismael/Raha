const prisma = require('../config/db');
const countryService = require('../services/country.service');
const { signToken } = require('../utils/jwt');

const USER_SELECT = {
  id: true, firstName: true, lastName: true, phone: true, email: true, avatarUrl: true, countryId: true,
};

// GET /api/users/me
async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth.id }, select: USER_SELECT });
    if (!user) return res.status(404).json({ message: 'Compte introuvable' });
    res.json(user);
  } catch (err) { next(err); }
}

// PATCH /api/users/me  { firstName?, lastName?, email?, avatarUrl?, countryId? }
// Changer de pays depuis le profil renvoie un nouveau jeton (le pays y est inscrit).
async function updateMe(req, res, next) {
  try {
    const { firstName, lastName, email, avatarUrl, countryId } = req.body;
    let nextCountryId;
    if (countryId) {
      const country = await countryService.getCountry(countryId);
      if (!country || !country.active) return res.status(400).json({ message: "Ce pays n'est pas ouvert sur Raha" });
      nextCountryId = country.id;
    }
    const user = await prisma.user.update({
      where: { id: req.auth.id },
      data: { firstName, lastName, email, avatarUrl, countryId: nextCountryId },
      select: USER_SELECT,
    });
    const token = signToken({ id: user.id, role: 'USER', countryId: user.countryId });
    res.json({ user, token });
  } catch (err) { next(err); }
}

module.exports = { getMe, updateMe };
