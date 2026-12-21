const prisma = require('../../config/db');

// Codes promo des courses à la demande.
// Un code est valable dans un pays (ou dans tous les pays s'il s'agit d'un
// pourcentage), sur une période, avec un nombre d'utilisations limité.
// L'utilisation n'est comptée qu'une fois la course terminée.

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

function fail(reason, message) {
  return { valid: false, reason, message };
}

// Vérifie un code pour un usager, un pays et un sous-total donnés.
// Retourne { valid, promo, discount, message }.
async function evaluatePromo({ code, userId, country, subtotal }) {
  const normalized = normalizeCode(code);
  if (!normalized) return fail('EMPTY', 'Code promo vide');
  const promo = await prisma.promoCode.findUnique({ where: { code: normalized } });
  const now = new Date();
  if (!promo || !promo.active) return fail('UNKNOWN', 'Code promo inconnu ou désactivé');
  if (promo.countryId && promo.countryId !== country.id) return fail('COUNTRY', "Ce code n'est pas valable dans ce pays");
  if (promo.discountType === 'FIXED' && promo.currency && promo.currency !== country.currency) {
    return fail('CURRENCY', "Ce code n'est pas valable dans ce pays");
  }
  if (promo.startsAt && promo.startsAt > now) return fail('NOT_STARTED', "Ce code n'est pas encore actif");
  if (promo.endsAt && promo.endsAt < now) return fail('EXPIRED', 'Ce code a expiré');
  if (promo.maxUses != null && promo.usedCount >= promo.maxUses) return fail('EXHAUSTED', 'Ce code a atteint son nombre maximum d’utilisations');
  if (promo.minFare != null && subtotal != null && subtotal < promo.minFare) {
    return fail('MIN_FARE', 'Course trop courte pour ce code');
  }
  if (userId) {
    const [uses, completedRides] = await Promise.all([
      prisma.promoRedemption.count({ where: { promoCodeId: promo.id, userId } }),
      promo.firstRideOnly ? prisma.ride.count({ where: { userId, status: 'COMPLETED' } }) : Promise.resolve(0),
    ]);
    if (uses >= promo.maxUsesPerUser) return fail('ALREADY_USED', 'Vous avez déjà utilisé ce code');
    if (promo.firstRideOnly && completedRides > 0) return fail('FIRST_RIDE', 'Ce code est réservé à la première course');
  }
  let discount = 0;
  if (subtotal != null) {
    discount = promo.discountType === 'PERCENT'
      ? Math.round((subtotal * Math.min(100, promo.value)) / 100)
      : promo.value;
    if (promo.maxDiscount != null) discount = Math.min(discount, promo.maxDiscount);
    discount = Math.max(0, Math.min(discount, subtotal));
  }
  return { valid: true, promo, discount, message: promo.description || 'Code promo appliqué' };
}

// Enregistre l'utilisation (course terminée). Idempotent : une seule par course.
async function redeemPromo(tx, ride) {
  if (!ride.promoCodeId || !ride.discount) return;
  const existing = await tx.promoRedemption.findUnique({ where: { rideId: ride.id } });
  if (existing) return;
  await tx.promoRedemption.create({
    data: { promoCodeId: ride.promoCodeId, userId: ride.userId, rideId: ride.id, amount: ride.discount, currency: ride.currency },
  });
  await tx.promoCode.update({ where: { id: ride.promoCodeId }, data: { usedCount: { increment: 1 } } });
}

module.exports = { evaluatePromo, redeemPromo, normalizeCode };
