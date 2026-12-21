import { parsePhoneNumberFromString, CountryCode } from 'libphonenumber-js';

// Numéro au format international E.164 (ex : +2693212345), ou null si invalide.
// `countryIso` sert à interpréter un numéro saisi sans indicatif.
export function toE164(raw: string, countryIso?: string): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^00/, '+');
  const parsed = parsePhoneNumberFromString(cleaned, countryIso as CountryCode | undefined);
  if (!parsed || !parsed.isPossible()) return null;
  return parsed.number;
}

// Exemple de saisie pour un pays, ex : "+269 …"
export function phonePlaceholder(dialCode: string): string {
  return `${dialCode} …`;
}
