import { useEffect, useState } from 'react';
import { useCountry } from '../context/CountryContext';
import { openMeteoUrl } from '../utils/weather';

export interface DayForecast { date: string; max: number; min: number; code: number }
export interface WeatherData { temp: number; code: number; daily: DayForecast[] }

// Météo réelle (Open-Meteo, sans clé) de la ville principale du pays choisi :
// température actuelle + prévisions des 7 prochains jours.
export function useWeather(): { data: WeatherData | null; loading: boolean } {
  const { country, capital } = useCountry();
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(openMeteoUrl(capital.lat, capital.lng, country.timezone, true))
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const daily: DayForecast[] = json.daily.time.map((date: string, i: number) => ({
          date,
          max: Math.round(json.daily.temperature_2m_max[i]),
          min: Math.round(json.daily.temperature_2m_min[i]),
          code: json.daily.weathercode[i],
        }));
        setData({ temp: Math.round(json.current_weather.temperature), code: json.current_weather.weathercode, daily });
      })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [country.id]);

  return { data, loading };
}
