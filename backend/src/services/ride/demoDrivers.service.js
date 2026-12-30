const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../../config/db');
const { defaultFare } = require('../../config/fares.data');
const { haversineKm } = require('./geo');

// ------------------------------------------------------------
// Chauffeurs d'exemple (DEMO) : ~20 par pays, créés automatiquement au
// démarrage du serveur (idempotent), avec un véhicule et une position en
// ligne autour des villes du pays. Une simulation leur fait accepter les
// courses, venir chercher le passager et le conduire (voir
// startDemoSimulator), pour que la commande de course fonctionne de bout
// en bout avant l'arrivée de vrais chauffeurs.
//
// Leur téléphone n'est jamais communiqué (colonne isDemo). Pour les retirer
// : DELETE FROM independent_drivers WHERE "isDemo" = true (véhicules et
// présences sont supprimés en cascade côté véhicules ; supprimer aussi les
// lignes driver_presence correspondantes).
// ------------------------------------------------------------

const PER_COUNTRY = 20;

const NAMES = {
  fr: {
    first: ['Moussa', 'Ibrahim', 'Abdoul', 'Mamadou', 'Jean', 'Pierre', 'Serge', 'Aristide', 'Fabrice', 'Boubacar', 'Ousmane', 'Samuel', 'Eric', 'Patrick', 'Yannick', 'Didier', 'Landry', 'Cheikh', 'Mohamed', 'Karim', 'Hervé', 'Alain', 'Salif', 'Issa'],
    last: ['Diallo', 'Traoré', 'Koné', 'Ouattara', 'Ndiaye', 'Sow', 'Konaté', 'Mbarga', 'Ndong', 'Bamba', 'Camara', 'Sanogo', 'Coulibaly', 'Diop', 'Fofana', 'Touré', 'Keita', 'Bah', 'Barry', 'Sylla', 'Cissé', 'Dembélé', 'Mbaye', 'Fall'],
  },
  en: {
    first: ['Michael', 'David', 'Samuel', 'Daniel', 'Joseph', 'Peter', 'James', 'Emmanuel', 'John', 'Kwame', 'Chidi', 'Tendai', 'Brian', 'Kevin', 'Isaac', 'Paul', 'Moses', 'Felix', 'Victor', 'Collins', 'George', 'Simon', 'Andrew', 'Henry'],
    last: ['Mensah', 'Okafor', 'Adeyemi', 'Owusu', 'Banda', 'Mwangi', 'Otieno', 'Nkosi', 'Dlamini', 'Moyo', 'Kamau', 'Boateng', 'Asante', 'Phiri', 'Mutasa', 'Ndlovu', 'Smith', 'Johnson', 'Williams', 'Brown', 'Taylor', 'Clarke', 'Wright', 'Walker'],
  },
  ar: {
    first: ['Ahmed', 'Mohamed', 'Youssef', 'Karim', 'Omar', 'Hassan', 'Khaled', 'Mahmoud', 'Samir', 'Rachid', 'Hamza', 'Bilal', 'Amine', 'Tarek', 'Nabil', 'Walid', 'Sofiane', 'Anis', 'Farid', 'Hicham', 'Slim', 'Adel', 'Ali', 'Mustapha'],
    last: ['Benali', 'Haddad', 'Mansouri', 'Cherif', 'Khalil', 'Saidi', 'Boukhari', 'Zerrouki', 'Amrani', 'Idrissi', 'Tazi', 'Alaoui', 'Bennani', 'Ould Ahmed', 'Gharbi', 'Trabelsi', 'Jaziri', 'Nasser', 'Hamdi', 'Fakhri', 'Sabri', 'Bouzid', 'Lahlou', 'Slimani'],
  },
  es: {
    first: ['Carlos', 'Luis', 'Jorge', 'Miguel', 'Javier', 'Andrés', 'Diego', 'Pablo', 'Sergio', 'Fernando', 'Ricardo', 'Manuel', 'Rafael', 'Alberto', 'Héctor', 'Óscar', 'Raúl', 'Víctor', 'Marcos', 'Iván', 'Eduardo', 'Julio', 'Emilio', 'Mateo'],
    last: ['García', 'Rodríguez', 'Martínez', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez', 'Díaz', 'Reyes', 'Morales', 'Ortiz', 'Castro', 'Vargas', 'Ruiz', 'Mendoza', 'Silva', 'Herrera', 'Medina', 'Aguilar'],
  },
  pt: {
    first: ['João', 'Carlos', 'António', 'José', 'Manuel', 'Paulo', 'Pedro', 'Miguel', 'Rui', 'Tiago', 'Fernando', 'Luís', 'Bruno', 'Nuno', 'Hélder', 'Domingos', 'Eduardo', 'Mário', 'Rafael', 'André', 'Sérgio', 'Victor', 'Jorge', 'Alberto'],
    last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques', 'Alves', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho', 'Teixeira', 'Moreira', 'Correia', 'Mendes', 'Nunes'],
  },
  it: {
    first: ['Marco', 'Luca', 'Giuseppe', 'Francesco', 'Andrea', 'Matteo', 'Davide', 'Simone', 'Stefano', 'Paolo', 'Roberto', 'Alessandro', 'Antonio', 'Giorgio', 'Fabio', 'Enrico', 'Daniele', 'Lorenzo', 'Riccardo', 'Claudio', 'Massimo', 'Nicola', 'Pietro', 'Gabriele'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Costa', 'Giordano', 'Mancini', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani'],
  },
  de: {
    first: ['Thomas', 'Michael', 'Stefan', 'Andreas', 'Peter', 'Markus', 'Christian', 'Jürgen', 'Klaus', 'Frank', 'Martin', 'Uwe', 'Jan', 'Lukas', 'Tobias', 'Matthias', 'Florian', 'Daniel', 'Sven', 'Dirk', 'Felix', 'Jonas', 'Moritz', 'Bernd'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann', 'Lange', 'Werner'],
  },
  km: {
    first: ['Ahmed', 'Said', 'Soilihi', 'Ali', 'Abdou', 'Mohamed', 'Youssouf', 'Nassur', 'Ibrahim', 'Hamidou', 'Salim', 'Faïz', 'Anli', 'Bacar', 'Mmadi', 'Daoud', 'Chamsidine', 'Toihir', 'Ismael', 'Nadjim', 'Fahad', 'Kassim', 'Mourad', 'Zaid'],
    last: ['Abdallah', 'Mohamed', 'Said', 'Ali', 'Ahamada', 'Soilihi', 'Madi', 'Ben Ali', 'Abdou', 'Hassane', 'Salim', 'Allaoui', 'Msa', 'Mze', 'Boina', 'Combo', 'Halidi', 'Issouf', 'Mchangama', 'Ousseni', 'Saandi', 'Toihir', 'Youssouf', 'Said Omar'],
  },
};

const CARS = [
  { brand: 'Toyota', model: 'Corolla', seats: 5 }, { brand: 'Toyota', model: 'Yaris', seats: 5 },
  { brand: 'Hyundai', model: 'Accent', seats: 5 }, { brand: 'Kia', model: 'Rio', seats: 5 },
  { brand: 'Peugeot', model: '301', seats: 5 }, { brand: 'Renault', model: 'Logan', seats: 5 },
  { brand: 'Suzuki', model: 'Dzire', seats: 5 }, { brand: 'Nissan', model: 'Sentra', seats: 5 },
  { brand: 'Volkswagen', model: 'Polo', seats: 5 }, { brand: 'Toyota', model: 'Camry', seats: 5 },
  { brand: 'Honda', model: 'Civic', seats: 5 }, { brand: 'Dacia', model: 'Sandero', seats: 5 },
];
const COLORS = ['Blanc', 'Noir', 'Gris', 'Bleu', 'Argent', 'Rouge'];

// Générateur pseudo-aléatoire déterministe : mêmes chauffeurs à chaque exécution
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

function nameGroup(country) {
  if (country.id === 'KM') return NAMES.km;
  return NAMES[country.defaultLocale] || NAMES.fr;
}

function countryNum(id) {
  return (id.charCodeAt(0) - 65) * 26 + (id.charCodeAt(1) - 65);
}

async function ensureDemoDrivers() {
  const countries = await prisma.country.findMany({ where: { active: true }, include: { cities: { where: { active: true } } } });
  const passwordHash = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 6);
  let created = 0;

  for (const country of countries) {
    const existing = await prisma.independentDriver.count({ where: { countryId: country.id, isDemo: true } });
    if (existing >= PER_COUNTRY) continue;
    const centers = country.cities.length
      ? country.cities
      : [{ name: 'Centre', lat: country.mapCenterLat, lng: country.mapCenterLng, isCapital: true }];
    const names = nameGroup(country);
    const cn = String(countryNum(country.id)).padStart(3, '0');

    const drivers = []; const vehicles = []; const presences = [];
    for (let i = existing; i < PER_COUNTRY; i++) {
      const r = rng(`${country.id}-${i}`);
      const id = crypto.randomUUID();
      const vehicleId = crypto.randomUUID();
      const type = i < 14 ? 'TAXI' : 'VOITURE';
      const car = pick(r, CARS);
      // Les villes les plus grandes (capitale d'abord) reçoivent plus de chauffeurs
      const city = i % 3 === 0 || centers.length === 1 ? (centers.find((c) => c.isCapital) || centers[0]) : centers[i % centers.length];
      const angle = r() * Math.PI * 2;
      const distKm = 0.4 + r() * 3.2;
      const lat = city.lat + (Math.sin(angle) * distKm) / 111;
      const lng = city.lng + (Math.cos(angle) * distKm) / (111 * Math.max(0.2, Math.cos((city.lat * Math.PI) / 180)));
      const fare = defaultFare(country, type);
      const num = String(i + 1).padStart(2, '0');
      drivers.push({
        id,
        professionalCode: `RAHA-CH-D${country.id}${String(i + 1).padStart(3, '0')}`,
        firstName: pick(r, names.first),
        lastName: pick(r, names.last),
        phone: `${country.dialCode}0000${cn}${num}`,
        passwordHash,
        countryId: country.id,
        zones: [city.name],
        services: ['Course à la demande'],
        status: 'APPROVED',
        ratingAvg: Math.round((4.5 + r() * 0.5) * 100) / 100,
        ratingCount: 20 + Math.floor(r() * 380),
        isDemo: true,
      });
      vehicles.push({
        id: vehicleId,
        independentDriverId: id,
        countryId: country.id,
        type,
        brand: car.brand,
        model: car.model,
        plateNumber: `${country.id}-${cn}${num}-RH`,
        seatCapacity: car.seats,
        features: ['Climatisation'],
        transmission: r() > 0.7 ? 'AUTOMATIQUE' : 'MANUELLE',
        year: 2016 + Math.floor(r() * 9),
        basePrice: fare.baseFare,
        pricePerKm: fare.perKm,
        currency: country.currency,
        description: pick(r, COLORS),
        status: 'ACTIVE',
        currentLat: lat,
        currentLng: lng,
        locationUpdatedAt: new Date(),
      });
      presences.push({
        independentDriverId: id,
        countryId: country.id,
        vehicleId,
        vehicleType: type,
        online: true,
        onlineSince: new Date(),
        lat, lng,
        heading: Math.round(r() * 360),
        speedKmh: 0,
        locationUpdatedAt: new Date(),
      });
    }
    try {
      // Tout ou rien par pays : jamais de chauffeur sans véhicule ni position
      await prisma.$transaction([
        prisma.independentDriver.createMany({ data: drivers }),
        prisma.vehicle.createMany({ data: vehicles }),
        prisma.driverPresence.createMany({ data: presences }),
      ]);
      created += drivers.length;
    } catch (err) {
      console.error(`[demo] ${country.id} : ${err.message.split('\n').slice(-2).join(' ')}`);
    }
  }
  if (created) console.log(`[demo] ${created} chauffeurs d'exemple créés`);
  return created;
}

// ------------------------------------------------------------
// Simulation (toutes les 2 secondes)
// ------------------------------------------------------------

const TICK_MS = 2000;
const SIM_SPEED_KMH = 50;
const ARRIVE_RADIUS_KM = 0.04;
const WAIT_BEFORE_START_MS = 12 * 1000;
const WANDER_EVERY_MS = 20 * 1000;

function bearing(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function stepToward(from, to, stepKm) {
  const d = haversineKm(from.lat, from.lng, to.lat, to.lng);
  if (d <= stepKm) return { lat: to.lat, lng: to.lng, arrived: true, distanceKm: d };
  const f = stepKm / d;
  return { lat: from.lat + (to.lat - from.lat) * f, lng: from.lng + (to.lng - from.lng) * f, arrived: false, distanceKm: d };
}

// Appelle un contrôleur HTTP comme le ferait l'app du chauffeur
function callController(fn, { auth, params = {}, body = {} }) {
  return new Promise((resolve, reject) => {
    const res = { json: resolve, status() { return this; } };
    fn({ auth, params, body, query: {} }, res, reject);
  });
}

let ctrl = null;
let presenceService = null;
function lazy() {
  if (!ctrl) { ctrl = require('../../controllers/ride.controller'); presenceService = require('./presence.service'); }
}

let lastWander = 0;
let ticking = false;

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    lazy();
    const now = Date.now();

    // 1) Les chauffeurs libres restent « en ligne » et bougent légèrement
    if (now - lastWander > WANDER_EVERY_MS) {
      lastWander = now;
      await prisma.$executeRawUnsafe(`
        UPDATE "driver_presence" SET
          "lat" = "lat" + (random() - 0.5) * 0.0006,
          "lng" = "lng" + (random() - 0.5) * 0.0006,
          "heading" = floor(random() * 360),
          "locationUpdatedAt" = now()
        WHERE "online" = true AND "currentRideId" IS NULL AND "independentDriverId" IN (
          SELECT "id" FROM "independent_drivers" WHERE "isDemo" = true)`);
    }

    // 2) Offres adressées à un chauffeur d'exemple : il accepte après 4 à 9 secondes
    const offers = await prisma.rideOffer.findMany({
      where: { status: 'PENDING', expiresAt: { gt: new Date() } },
      take: 100,
    }).catch(() => []);
    const demoIds = offers.length
      ? new Set((await prisma.independentDriver.findMany({
        where: { id: { in: offers.map((o) => o.independentDriverId).filter(Boolean) }, isDemo: true }, select: { id: true },
      })).map((d) => d.id))
      : new Set();
    for (const o of offers) {
      if (!o.independentDriverId || !demoIds.has(o.independentDriverId)) continue;
      const delay = 4000 + (parseInt(o.id.slice(-2), 16) % 6) * 1000;
      if (now - new Date(o.sentAt).getTime() < delay) continue;
      await callController(ctrl.acceptOffer, {
        auth: { role: 'INDEPENDENT_DRIVER', id: o.independentDriverId }, params: { offerId: o.id },
      }).catch((err) => console.error('[demo] accept', err.message));
    }

    // 3) Courses confiées à un chauffeur d'exemple : trajet simulé
    const rides = await prisma.ride.findMany({
      where: {
        status: { in: ['DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'IN_PROGRESS'] },
        independentDriver: { isDemo: true },
      },
      take: 100,
    });
    for (const ride of rides) {
      const auth = { role: 'INDEPENDENT_DRIVER', id: ride.independentDriverId };
      const pres = await prisma.driverPresence.findUnique({ where: { independentDriverId: ride.independentDriverId } });
      if (!pres || pres.lat == null) continue;
      const here = { lat: pres.lat, lng: pres.lng };
      const stepKm = (SIM_SPEED_KMH * (TICK_MS / 1000)) / 3600;

      if (ride.status === 'DRIVER_ASSIGNED') {
        const next = stepToward(here, { lat: ride.pickupLat, lng: ride.pickupLng }, stepKm);
        await presenceService.updateLocation(auth, { lat: next.lat, lng: next.lng, heading: bearing(here.lat, here.lng, ride.pickupLat, ride.pickupLng), speedKmh: SIM_SPEED_KMH });
        if (next.arrived || next.distanceKm < ARRIVE_RADIUS_KM) {
          await callController(ctrl.driverArrived, { auth, params: { id: ride.id } }).catch((e) => console.error('[demo] arrived', e.message));
        }
      } else if (ride.status === 'DRIVER_ARRIVED') {
        if (now - new Date(ride.arrivedAt || now).getTime() >= WAIT_BEFORE_START_MS) {
          await callController(ctrl.startRide, { auth, params: { id: ride.id }, body: { pin: ride.pickupPin } }).catch((e) => console.error('[demo] start', e.message));
        }
      } else if (ride.status === 'IN_PROGRESS') {
        const next = stepToward(here, { lat: ride.dropoffLat, lng: ride.dropoffLng }, stepKm);
        await presenceService.updateLocation(auth, { lat: next.lat, lng: next.lng, heading: bearing(here.lat, here.lng, ride.dropoffLat, ride.dropoffLng), speedKmh: SIM_SPEED_KMH });
        if (next.arrived || next.distanceKm < ARRIVE_RADIUS_KM) {
          await callController(ctrl.completeRide, { auth, params: { id: ride.id }, body: { cashCollected: true } }).catch((e) => console.error('[demo] complete', e.message));
        }
      }
    }
  } catch (err) {
    console.error('[demo] simulation', err.message);
  } finally {
    ticking = false;
  }
}

let timer = null;
function startDemoSimulator() {
  if (timer) return;
  ensureDemoDrivers().catch((err) => console.error('[demo] création des chauffeurs', err.message));
  timer = setInterval(tick, TICK_MS);
  if (timer.unref) timer.unref();
}

module.exports = { ensureDemoDrivers, startDemoSimulator };
