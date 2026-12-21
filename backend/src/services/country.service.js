const prisma = require('../config/db');
const { DEFAULT_COUNTRY_ID } = require('../config/countries.data');

// Cache mémoire des pays (configuration lue à chaque requête : pays en
// contexte, devise, fuseau, vitesse ETA...). Rafraîchi toutes les 5 minutes,
// ou immédiatement après une modification par un super-admin (invalidate()).
const TTL_MS = 5 * 60 * 1000;
let cache = null; // { at, byId: Map<id, country> }

async function load() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.byId;
  const countries = await prisma.country.findMany({
    include: {
      cities: { where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
      services: { where: { active: true, service: { active: true } }, include: { service: true } },
    },
  });
  cache = { at: Date.now(), byId: new Map(countries.map((c) => [c.id, c])) };
  return cache.byId;
}

function invalidate() {
  cache = null;
}

function normalizeId(id) {
  return typeof id === 'string' ? id.trim().toUpperCase() : null;
}

// Pays par code ISO (actif ou non). null si inconnu.
async function getCountry(id) {
  const key = normalizeId(id);
  if (!key) return null;
  const byId = await load();
  return byId.get(key) || null;
}

async function getDefaultCountry() {
  return getCountry(DEFAULT_COUNTRY_ID);
}

async function listCountries({ includeInactive = false } = {}) {
  const byId = await load();
  return [...byId.values()]
    .filter((c) => includeInactive || c.active)
    .sort((a, b) => (a.id === DEFAULT_COUNTRY_ID ? -1 : b.id === DEFAULT_COUNTRY_ID ? 1 : a.name.localeCompare(b.name, 'fr')));
}

// Services ouverts dans un pays, triés pour l'affichage.
function servicesOf(country) {
  if (!country) return [];
  return country.services
    .map((sc) => sc.service)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ id, name, category, uiType, purpose, sortOrder }) => ({ id, name, category, uiType, purpose, sortOrder }));
}

function isServiceEnabled(country, serviceId) {
  return servicesOf(country).some((s) => s.id === serviceId);
}

// Vitesse moyenne pour l'ETA : celle de la ville si renseignée, sinon celle du pays.
function averageSpeedKmh(country, cityName) {
  if (cityName && country) {
    const city = country.cities.find((c) => c.name.toLowerCase() === String(cityName).toLowerCase());
    if (city && city.averageSpeedKmh) return city.averageSpeedKmh;
  }
  return country?.averageSpeedKmh || 30;
}

// Représentation publique d'un pays (envoyée à l'app mobile / aux plateformes web).
function toPublic(country, { withDetails = false } = {}) {
  if (!country) return null;
  const base = {
    id: country.id,
    iso3: country.iso3,
    name: country.name,
    nameEn: country.nameEn,
    flag: country.flag,
    currency: country.currency,
    currencyDecimals: country.currencyDecimals,
    dialCode: country.dialCode,
    timezone: country.timezone,
    defaultLocale: country.defaultLocale,
    languages: country.languages,
    active: country.active,
  };
  if (!withDetails) return base;
  return {
    ...base,
    map: {
      latitude: country.mapCenterLat,
      longitude: country.mapCenterLng,
      latitudeDelta: country.mapLatitudeDelta,
      longitudeDelta: country.mapLongitudeDelta,
    },
    averageSpeedKmh: country.averageSpeedKmh,
    paymentProviders: country.paymentProviders,
    driverDocuments: country.driverDocuments,
    weatherUrl: country.weatherUrl,
    cities: country.cities.map((c) => ({
      id: c.id, name: c.name, lat: c.lat, lng: c.lng, isCapital: c.isCapital,
      bounds: c.minLat != null ? { minLat: c.minLat, maxLat: c.maxLat, minLng: c.minLng, maxLng: c.maxLng } : null,
    })),
    services: servicesOf(country),
  };
}

module.exports = {
  getCountry, getDefaultCountry, listCountries, servicesOf, isServiceEnabled,
  averageSpeedKmh, toPublic, invalidate, DEFAULT_COUNTRY_ID,
};
