const crypto = require('crypto');
const prisma = require('../../config/db');
const { USD_RATE } = require('../../config/fares.data');
const { citiesOf, zonesForCountry } = require('./zones');

// Prix de location par heure (indicatif) : vélo 1,5 $ / moto 3 $, converti en devise locale
function hourlyPriceMinor(country, kind) {
  const usd = kind === 'MOTO' ? 3 : 1.5;
  const rate = USD_RATE[country.currency] || 1;
  const dec = country.currencyDecimals ?? 0;
  let major = usd * rate;
  if (major >= 1000) major = Math.round(major / 100) * 100;
  else if (major >= 100) major = Math.round(major / 10) * 10;
  else if (dec === 0) major = Math.max(1, Math.round(major));
  else major = Math.round(major * 2) / 2;
  return Math.round(major * 10 ** dec);
}

const BIKES = ['VTT Trek', 'Vélo de ville', 'Vélo électrique', 'VTT Rockrider', 'Vélo de route'];
const MOTOS = ['Honda CG 125', 'Yamaha YBR', 'Suzuki GN', 'TVS Apache', 'Bajaj Boxer'];
const RIDERS = ['Amina', 'Karim', 'Fatima', 'Yanis', 'Sofia', 'Lamine', 'Chloé', 'Idriss', 'Nour', 'Tidiane'];

function rnd(a, b) { return a + Math.random() * (b - a); }
function code() { return 'RAHA-' + crypto.randomBytes(3).toString('hex').toUpperCase(); }

async function ensureOutingDemo() {
  const countries = await prisma.country.findMany({ where: { active: true }, include: { cities: { where: { active: true } } } });
  let vehicles = 0; let outings = 0;
  for (const country of countries) {
    try {
      const count = await prisma.rentalVehicle.count({ where: { countryId: country.id, isDemo: true } });
      const cities = citiesOf(country);
      if (count === 0) {
        const rows = [];
        for (const city of cities) {
          for (const kind of ['BIKE', 'MOTO']) {
            for (let i = 0; i < 5; i++) {
              rows.push({
                countryId: country.id, cityId: city.id, kind,
                name: (kind === 'BIKE' ? BIKES : MOTOS)[i],
                helmet: true,
                pricePerHourMinor: hourlyPriceMinor(country, kind),
                lat: city.lat + rnd(-0.025, 0.025), lng: city.lng + rnd(-0.025, 0.025),
                isDemo: true,
              });
            }
          }
        }
        await prisma.rentalVehicle.createMany({ data: rows });
        vehicles += rows.length;
      }
      const demoOut = await prisma.outing.count({ where: { countryId: country.id, isDemo: true } });
      if (demoOut === 0) {
        const zones = zonesForCountry(country).filter((z) => z.key.endsWith(':C'));
        for (const z of zones) {
          for (const kind of ['BIKE', 'MOTO']) {
            const n = 3 + Math.floor(Math.random() * 3);
            const members = [];
            for (let i = 0; i < n; i++) {
              members.push({
                name: RIDERS[(i * 3 + (kind === 'MOTO' ? 1 : 0)) % RIDERS.length],
                distanceKm: Math.round(rnd(1.5, 14) * 10) / 10,
                lastLat: z.lat + rnd(-0.02, 0.02), lastLng: z.lng + rnd(-0.02, 0.02), lastAt: new Date(),
              });
            }
            const host = members[0].name;
            await prisma.outing.create({
              data: {
                hostName: host, countryId: country.id, cityId: z.cityId, zoneKey: z.key, zoneName: z.name, zoneLat: z.lat, zoneLng: z.lng,
                kind, mode: 'GROUP',
                title: kind === 'BIKE' ? `Balade à vélo · ${z.cityName}` : `Sortie moto · ${z.cityName}`,
                status: 'ACTIVE', startsAt: new Date(), startedAt: new Date(Date.now() - 25 * 60000),
                inviteCode: code(), isDemo: true, currency: country.currency,
                members: { create: members },
                messages: { create: [{ authorName: host, text: 'Bienvenue ! On fait une boucle tranquille, rejoignez-nous.' }] },
              },
            });
            outings++;
          }
        }
      }
    } catch (e) { console.error('[outings-demo]', country.id, e.message); }
  }
  if (vehicles || outings) console.log(`[outings-demo] ${vehicles} véhicules, ${outings} sorties d'exemple créés`);
}

module.exports = { ensureOutingDemo, hourlyPriceMinor };
