const express = require('express');
const router = express.Router();

// Page web publique de partage d'une course : la personne qui reçoit le
// lien (famille, ami) voit le chauffeur, le véhicule et sa position en
// direct, sans installer l'app. Carte OpenStreetMap (Leaflet), gratuite.
// GET /share/:token

function page(token) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maya — Trajet partagé</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  body { margin: 0; font-family: -apple-system, Segoe UI, Roboto, sans-serif; background: #FBF6EC; color: #1B2A2A; }
  header { background: #0B4F4A; color: #fff; padding: 14px 18px; font-weight: 700; }
  #map { height: 60vh; }
  .card { background: #fff; margin: 12px; padding: 14px 16px; border-radius: 14px; box-shadow: 0 2px 10px rgba(0,0,0,.08); }
  .status { font-size: 13px; font-weight: 700; color: #1E9E6F; margin-bottom: 6px; }
  .muted { color: #5B6B6A; font-size: 14px; }
</style>
</head>
<body>
<header>Maya — Trajet partagé</header>
<div id="map"></div>
<div class="card">
  <div class="status" id="status">Chargement…</div>
  <div id="who"></div>
  <div class="muted" id="route"></div>
  <div class="muted" id="vehicle"></div>
</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="/socket.io/socket.io.js"></script>
<script>
(function () {
  var TOKEN = ${JSON.stringify(token)};
  var LABELS = {
    SEARCHING: 'Recherche d\\u2019un chauffeur', DRIVER_ASSIGNED: 'Le chauffeur arrive', DRIVER_ARRIVED: 'Le chauffeur est arrivé',
    IN_PROGRESS: 'Course en cours', COMPLETED: 'Course terminée', CANCELLED: 'Course annulée', NO_DRIVER: 'Aucun chauffeur trouvé'
  };
  var map = L.map('map');
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
  var car = null;
  function text(id, value) { document.getElementById(id).textContent = value || ''; }
  function moveCar(lat, lng) {
    if (!car) car = L.circleMarker([lat, lng], { radius: 9, color: '#F0784B', fillOpacity: 1 }).addTo(map);
    car.setLatLng([lat, lng]);
  }
  function load() {
    fetch('/api/rides/shared/' + TOKEN).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.reference) { text('status', 'Lien invalide ou expiré'); return; }
      text('status', (LABELS[d.status] || d.status) + ' — ' + d.reference);
      text('who', d.passengerFirstName ? d.passengerFirstName + ' voyage avec Maya' : '');
      text('route', (d.pickup.name || 'Départ') + ' \\u2192 ' + (d.dropoff.name || 'Arrivée'));
      if (d.driver || d.vehicle) {
        text('vehicle', (d.driver ? 'Chauffeur : ' + d.driver.name + ' (\\u2605 ' + d.driver.rating + ')' : '')
          + (d.vehicle ? ' — ' + d.vehicle.brand + ' ' + d.vehicle.model + ', ' + d.vehicle.plateNumber : ''));
      }
      var a = [d.pickup.lat, d.pickup.lng], b = [d.dropoff.lat, d.dropoff.lng];
      L.marker(a).addTo(map); L.marker(b).addTo(map);
      L.polyline([a, b], { color: '#17B6A7', dashArray: '6 6' }).addTo(map);
      map.fitBounds([a, b], { padding: [40, 40] });
      if (d.lastLocation && !d.expired) moveCar(d.lastLocation.lat, d.lastLocation.lng);
    }).catch(function () { text('status', 'Impossible de charger le trajet'); });
  }
  load();
  try {
    var socket = io({ transports: ['websocket'] });
    socket.on('connect', function () { socket.emit('share:join', { token: TOKEN }); });
    socket.on('ride:driver_location', function (p) { moveCar(p.lat, p.lng); });
    socket.on('ride:updated', function () { load(); });
  } catch (e) { setInterval(load, 15000); }
})();
</script>
</body>
</html>`;
}

router.get('/:token', (req, res) => {
  const token = String(req.params.token);
  if (!/^[a-f0-9]{32}$/.test(token)) return res.status(404).send('Lien invalide');
  // Leaflet et les tuiles OpenStreetMap viennent de l'extérieur : CSP adaptée à cette page
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://unpkg.com",
    "style-src 'self' 'unsafe-inline' https://unpkg.com",
    "img-src 'self' data: https://*.tile.openstreetmap.org https://unpkg.com",
    "connect-src 'self' ws: wss:",
  ].join('; '));
  res.type('html').send(page(token));
});

module.exports = router;
