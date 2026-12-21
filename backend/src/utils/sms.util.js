// Envoi de SMS — le fournisseur est choisi selon le pays (voir
// src/services/sms/providers.js). Le pays est donné explicitement
// (countryId) ou déduit de l'indicatif du numéro (+269 -> KM).
// Chaque envoi est journalisé (table sms_logs) avec son coût estimé.
// Comportement "best-effort" : ne lève jamais d'erreur.

const prisma = require('../config/db');
const countryService = require('../services/country.service');
const { resolveProvider } = require('../services/sms/providers');
const { phoneCountry } = require('./phone');

async function sendSms(to, message, { countryId } = {}) {
  if (!to || !message) return { sent: false, reason: 'missing to/message' };

  let country = null;
  try {
    country = await countryService.getCountry(countryId || phoneCountry(to));
  } catch { /* pays introuvable : fournisseur par défaut */ }

  const provider = resolveProvider(country?.smsProvider || 'LOG');
  let result;
  try {
    result = await provider.send(to, message);
  } catch (err) {
    console.error('Erreur envoi SMS:', err.message);
    result = { sent: false, reason: err.message };
  }

  try {
    await prisma.smsLog.create({
      data: {
        countryId: country?.id || null,
        to,
        provider: provider.code,
        sent: !!result.sent,
        error: result.sent ? null : (result.reason || null),
        costUsdCents: result.sent ? (country?.smsUnitCostUsdCents ?? null) : null,
      },
    });
  } catch { /* le journal ne doit jamais bloquer */ }

  return result;
}

module.exports = { sendSms };
