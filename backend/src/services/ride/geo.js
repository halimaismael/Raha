// Calculs géographiques des courses à la demande.

// Distance à vol d'oiseau (km) — formule de Haversine
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Les routes ne sont pas droites : coefficient moyen route / vol d'oiseau
const ROAD_FACTOR = 1.3;

function isValidPoint(p) {
  return p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))
    && Math.abs(Number(p.lat)) <= 90 && Math.abs(Number(p.lng)) <= 180;
}

function toPoint(p) {
  return { lat: Number(p.lat), lng: Number(p.lng), name: p.name ? String(p.name).slice(0, 200) : null };
}

function googleKey() {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  return key && key !== 'xxx' ? key : null;
}

// Distance et durée par la route. Utilise Google Distance Matrix si une clé
// est configurée (GOOGLE_MAPS_API_KEY, facturation Google activée), sinon
// une estimation : distance à vol d'oiseau x 1,3 et vitesse moyenne du
// pays / de la ville.
async function routeEstimate(from, to, averageSpeedKmh) {
  const key = googleKey();
  if (key && typeof fetch === 'function') {
    try {
      const url = 'https://maps.googleapis.com/maps/api/distancematrix/json'
        + `?origins=${from.lat},${from.lng}&destinations=${to.lat},${to.lng}&mode=driving&key=${encodeURIComponent(key)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      const data = await res.json();
      const el = data?.rows?.[0]?.elements?.[0];
      if (el && el.status === 'OK') {
        return {
          distanceKm: Math.round((el.distance.value / 1000) * 10) / 10,
          durationMin: Math.max(1, Math.round(el.duration.value / 60)),
          source: 'google',
        };
      }
    } catch {
      // repli sur l'estimation locale
    }
  }
  const distanceKm = Math.max(0.3, haversineKm(from.lat, from.lng, to.lat, to.lng) * ROAD_FACTOR);
  const speed = averageSpeedKmh > 0 ? averageSpeedKmh : 30;
  return {
    distanceKm: Math.round(distanceKm * 10) / 10,
    durationMin: Math.max(1, Math.round((distanceKm / speed) * 60)),
    source: 'estimate',
  };
}

// Ville du pays la plus proche d'un point (pour la vitesse moyenne et la grille tarifaire de la ville)
function nearestCity(country, point, maxKm = 40) {
  let best = null;
  for (const city of country?.cities || []) {
    const d = haversineKm(point.lat, point.lng, city.lat, city.lng);
    if (d <= maxKm && (!best || d < best.d)) best = { city, d };
  }
  return best ? best.city : null;
}

// Distance parcourue réellement à partir des positions GPS successives
function pathLengthKm(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return Math.round(total * 10) / 10;
}

module.exports = { haversineKm, routeEstimate, nearestCity, pathLengthKm, isValidPoint, toPoint };
