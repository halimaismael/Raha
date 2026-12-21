// Crée ou met à jour les pays, villes et services à partir du référentiel
// src/config/countries.data.js. Idempotent : peut être relancé après avoir
// ajouté un pays ou modifié une configuration dans ce fichier.
//
//   npm run seed:countries
//
// Les réglages modifiés depuis Raha Ops (activation d'un pays, d'un service,
// vitesse moyenne...) sont ÉCRASÉS par ce script pour les pays du fichier :
// à n'utiliser que si le fichier est la référence.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { buildCountries, SERVICES, serviceCountryIds } = require('../src/config/countries.data');

const prisma = new PrismaClient();

async function main() {
  for (const { country, cities } of buildCountries()) {
    const { id, ...data } = country;
    await prisma.country.upsert({ where: { id }, update: data, create: { id, ...data } });
    for (const city of cities) {
      await prisma.city.upsert({
        where: { countryId_name: { countryId: id, name: city.name } },
        update: { lat: city.lat, lng: city.lng, isCapital: city.isCapital, sortOrder: city.sortOrder },
        create: { countryId: id, ...city },
      });
    }
  }
  for (const { countries, ...service } of SERVICES) {
    const { id, ...data } = service;
    await prisma.service.upsert({ where: { id }, update: data, create: { id, ...data } });
    for (const countryId of serviceCountryIds(service.category === 'GENERIC' ? service : { ...service, countries })) {
      await prisma.serviceCountry.upsert({
        where: { serviceId_countryId: { serviceId: id, countryId } },
        update: {},
        create: { serviceId: id, countryId },
      });
    }
  }
  const [countries, cities, links] = await Promise.all([
    prisma.country.count(), prisma.city.count(), prisma.serviceCountry.count(),
  ]);
  console.log(`✅ ${countries} pays, ${cities} villes, ${links} services activés par pays.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
