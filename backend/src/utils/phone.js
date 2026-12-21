const { parsePhoneNumberFromString } = require('libphonenumber-js');

// Validation internationale des numéros de téléphone (format E.164, ex :
// +2693212345). `countryId` (code ISO, ex "KM") sert à interpréter un numéro
// saisi sans indicatif ("321 23 45" -> +2693212345).
//
// Retourne le numéro normalisé, ou null s'il n'est pas valide.
function normalizePhone(raw, countryId) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^00/, '+');
  const parsed = parsePhoneNumberFromString(cleaned, countryId || undefined);
  if (!parsed || !parsed.isPossible()) return null;
  return parsed.number; // E.164
}

// Pays (ISO) d'un numéro E.164, si on peut le déterminer.
function phoneCountry(e164) {
  const parsed = e164 ? parsePhoneNumberFromString(e164) : null;
  return parsed?.country || null;
}

// Variantes à essayer pour retrouver un compte : les comptes créés avant le
// passage au format E.164 peuvent avoir été enregistrés tels que saisis
// (ex : "+269 321 23 45"). On cherche donc le numéro normalisé ET la saisie brute.
function phoneLookupValues(raw, countryId) {
  const values = new Set();
  if (raw && typeof raw === 'string') values.add(raw.trim());
  const normalized = normalizePhone(raw, countryId);
  if (normalized) values.add(normalized);
  return [...values];
}

// Dernier recours pour retrouver un compte dont le numéro a été enregistré
// avant le format E.164 sous une autre forme (espaces, tirets, sans
// indicatif : "+269 321 23 45", "321-23-45"...). Compare uniquement les
// chiffres. `table` : "users" | "independent_drivers" | "drivers".
// Retourne l'id trouvé, ou null. (Le script scripts/normalize-phones.js
// remet ces numéros au propre une fois pour toutes.)
const LEGACY_TABLES = new Set(['users', 'independent_drivers', 'drivers']);
async function findIdByLegacyPhone(prisma, table, raw, countryId, dialCode) {
  if (!LEGACY_TABLES.has(table)) return null;
  const normalized = normalizePhone(raw, countryId);
  if (!normalized) return null;
  const digits = normalized.slice(1);
  const dial = (dialCode || '').replace(/\D/g, '');
  const rows = await prisma.$queryRawUnsafe(
    `SELECT id FROM "${table}"
     WHERE regexp_replace(phone, '[^0-9]', '', 'g') = $1
        OR ($2 <> '' AND $2 || regexp_replace(phone, '[^0-9]', '', 'g') = $1)
     LIMIT 2`,
    digits, dial,
  );
  return rows.length === 1 ? rows[0].id : null;
}

module.exports = { normalizePhone, phoneCountry, phoneLookupValues, findIdByLegacyPhone };
