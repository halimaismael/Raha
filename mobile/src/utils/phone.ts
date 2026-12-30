import { parsePhoneNumberFromString, CountryCode } from 'libphonenumber-js';

// Numéro au format international E.164 (ex : +2693212345), ou null si invalide.
// `countryIso` sert à interpréter un numéro saisi sans indicatif.
export function toE164(raw: string, countryIso?: string): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^00/, '+');
  const iso = countryIso as CountryCode | undefined;

  // Plusieurs lectures possibles : le « 0 » du début est tantôt un préfixe
  // national à retirer (ex : Comores), tantôt une partie du numéro (ex : Bénin
  // depuis fin 2024, où les numéros ont 10 chiffres et commencent par 01).
  // On garde la première lecture qui est un numéro VALIDE, sinon la première possible.
  const candidates = [cleaned];
  if (!cleaned.startsWith('+')) candidates.push(cleaned.replace(/^0+/, ''));

  let possible: string | null = null;
  for (const c of candidates) {
    const parsed = parsePhoneNumberFromString(c, iso);
    if (!parsed) continue;
    if (parsed.isValid()) return parsed.number;
    if (!possible && parsed.isPossible()) possible = parsed.number;
  }
  return possible;
}

// Exemple de saisie pour un pays, ex : "+269 …"
export function phonePlaceholder(dialCode: string): string {
  return `${dialCode} …`;
}
