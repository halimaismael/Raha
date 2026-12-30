// Recherche d'adresses (OpenStreetMap / Nominatim, sans clé) et nom d'un point.
import * as Location from 'expo-location';

export interface PlaceResult { lat: number; lng: number; name: string; detail?: string }

const HEADERS = { 'User-Agent': 'RahaApp/1.0 (contact: support@raha.app)', 'Accept-Language': 'fr,en' };

export async function searchPlaces(query: string, countryId: string, near?: { lat: number; lng: number }): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  try {
    let url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&q=${encodeURIComponent(q)}&countrycodes=${countryId.toLowerCase()}`;
    if (near) {
      const d = 0.4;
      url += `&viewbox=${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`;
    }
    const res = await fetch(url, { headers: HEADERS });
    const data = await res.json();
    if (Array.isArray(data) && data.length) {
      return data.map((r: any) => {
        const a = r.address || {};
        const title = r.name || a.road || a.suburb || a.neighbourhood || String(r.display_name).split(',')[0];
        const city = a.city || a.town || a.village || a.suburb || a.county || '';
        return { lat: Number(r.lat), lng: Number(r.lon), name: [title, city].filter(Boolean).join(', '), detail: String(r.display_name).split(',').slice(1, 3).join(',').trim() };
      });
    }
  } catch { /* repli ci-dessous */ }
  try {
    const rows = await Location.geocodeAsync(q);
    return rows.slice(0, 5).map((r) => ({ lat: r.latitude, lng: r.longitude, name: q }));
  } catch {
    return [];
  }
}

export async function placeName(lat: number, lng: number): Promise<string | null> {
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (p) {
      const name = [p.name || p.street, p.city || p.district || p.subregion].filter(Boolean).join(', ');
      if (name) return name;
    }
  } catch { /* repli */ }
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lng}`, { headers: HEADERS });
    const r = await res.json();
    if (r?.display_name) return String(r.display_name).split(',').slice(0, 2).join(',').trim();
  } catch { /* aucun nom */ }
  return null;
}
