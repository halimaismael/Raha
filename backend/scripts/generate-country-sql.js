// Génère les INSERT SQL des pays, villes et services à partir du référentiel
// src/config/countries.data.js. Utilisé pour écrire la migration
// 20261221120000_multi_country ; pour mettre à jour une base existante,
// préférez `npm run seed:countries` (upsert via Prisma).
//
// Usage : node scripts/generate-country-sql.js > countries.sql
const { buildCountries, SERVICES, serviceCountryIds } = require('../src/config/countries.data');

const q = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return `'${String(v).replace(/'/g, "''")}'`;
};
const arr = (a) => `ARRAY[${a.map(q).join(', ')}]::TEXT[]`;

const lines = [];
lines.push('-- Pays');
for (const { country: c } of buildCountries()) {
  lines.push(
    `INSERT INTO "countries" ("id", "iso3", "name", "nameEn", "flag", "currency", "currencyDecimals", "dialCode", "timezone", "defaultLocale", "languages", "active", "mapCenterLat", "mapCenterLng", "mapLatitudeDelta", "mapLongitudeDelta", "averageSpeedKmh", "paymentProviders", "smsProvider", "smsUnitCostUsdCents", "driverDocuments", "weatherUrl", "updatedAt") VALUES (` +
    [c.id, c.iso3, c.name, c.nameEn, c.flag, c.currency, c.currencyDecimals, c.dialCode, c.timezone, c.defaultLocale].map(q).join(', ') +
    `, ${arr(c.languages)}, ${q(c.active)}, ${q(c.mapCenterLat)}, ${q(c.mapCenterLng)}, ${q(c.mapLatitudeDelta)}, ${q(c.mapLongitudeDelta)}, ${q(c.averageSpeedKmh)}, ${arr(c.paymentProviders)}, ${q(c.smsProvider)}, ${q(c.smsUnitCostUsdCents)}, ${q(JSON.stringify(c.driverDocuments))}::jsonb, ${q(c.weatherUrl)}, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;`
  );
}
lines.push('', '-- Villes');
for (const { country: c, cities } of buildCountries()) {
  for (const city of cities) {
    lines.push(
      `INSERT INTO "cities" ("id", "countryId", "name", "lat", "lng", "isCapital", "sortOrder") VALUES (gen_random_uuid()::text, ${q(c.id)}, ${q(city.name)}, ${q(city.lat)}, ${q(city.lng)}, ${q(city.isCapital)}, ${q(city.sortOrder)}) ON CONFLICT ("countryId", "name") DO NOTHING;`
    );
  }
}
lines.push('', '-- Services');
for (const s of SERVICES) {
  lines.push(
    `INSERT INTO "services" ("id", "name", "category", "uiType", "purpose", "sortOrder") VALUES (${q(s.id)}, ${q(s.name)}, ${q(s.category)}::"ServiceCategory", ${q(s.uiType)}, ${q(s.purpose)}, ${q(s.sortOrder)}) ON CONFLICT ("id") DO NOTHING;`
  );
}
lines.push('', '-- Services activés par pays (génériques : tous les pays ; spécialisés : Comores)');
for (const s of SERVICES) {
  for (const cid of serviceCountryIds(s)) {
    lines.push(`INSERT INTO "service_countries" ("serviceId", "countryId") VALUES (${q(s.id)}, ${q(cid)}) ON CONFLICT DO NOTHING;`);
  }
}
process.stdout.write(lines.join('\n') + '\n');
