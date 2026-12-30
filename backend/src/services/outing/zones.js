// Zones de sortie : pour chaque ville du pays, un secteur « Centre » et trois
// secteurs autour (Nord, Sud, Est), d'environ 4 km de rayon. Calculées, donc
// toujours cohérentes avec les villes du pays.
const OFFSET = 0.04; // ≈ 4,4 km
const SECTORS = [
  { code: 'C', name: 'Centre', dLat: 0, dLng: 0 },
  { code: 'N', name: 'Nord', dLat: OFFSET, dLng: 0 },
  { code: 'S', name: 'Sud', dLat: -OFFSET, dLng: 0 },
  { code: 'E', name: 'Est', dLat: 0, dLng: OFFSET },
];

function citiesOf(country) {
  const list = (country.cities || []).filter((c) => c.active !== false);
  if (list.length) return list;
  return [{ id: 'CTR', name: country.name, lat: country.mapCenterLat, lng: country.mapCenterLng }];
}

function zonesForCountry(country) {
  const out = [];
  for (const city of citiesOf(country)) {
    for (const s of SECTORS) {
      out.push({
        key: `${city.id}:${s.code}`,
        cityId: city.id,
        cityName: city.name,
        name: s.code === 'C' ? `${city.name} · Centre` : `${city.name} · ${s.name}`,
        lat: city.lat + s.dLat,
        lng: city.lng + s.dLng,
        radiusKm: 4,
      });
    }
  }
  return out;
}

module.exports = { zonesForCountry, citiesOf };
