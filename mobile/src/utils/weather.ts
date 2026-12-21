import { TFunction } from 'i18next';

// Traduction simplifiée des codes météo WMO utilisés par Open-Meteo
// (API météo gratuite, sans clé, disponible dans tous les pays).
export function describeWeatherCode(code: number, t: TFunction): { label: string; icon: string } {
  if (code === 0) return { label: t('weather.sunny'), icon: '☀️' };
  if ([1, 2].includes(code)) return { label: t('weather.partlyCloudy'), icon: '⛅' };
  if (code === 3) return { label: t('weather.cloudy'), icon: '☁️' };
  if ([45, 48].includes(code)) return { label: t('weather.foggy'), icon: '🌫️' };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: t('weather.drizzle'), icon: '🌦️' };
  if ([61, 63, 65, 80, 81, 82].includes(code)) return { label: t('weather.rainy'), icon: '🌧️' };
  if ([95, 96, 99].includes(code)) return { label: t('weather.stormy'), icon: '⛈️' };
  return { label: t('weather.sunny'), icon: '☀️' };
}

// URL Open-Meteo pour la ville principale du pays, dans son fuseau horaire
export function openMeteoUrl(lat: number, lng: number, timezone: string, daily = false): string {
  const params = `latitude=${lat}&longitude=${lng}&current_weather=true&timezone=${encodeURIComponent(timezone)}`;
  return `https://api.open-meteo.com/v1/forecast?${params}${daily ? '&daily=weathercode,temperature_2m_max,temperature_2m_min' : ''}`;
}
