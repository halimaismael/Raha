import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius } from '../theme/colors';
import { useCountry } from '../context/CountryContext';
import { describeWeatherCode, openMeteoUrl } from '../utils/weather';

// Open-Meteo : API météo gratuite, sans clé requise — donnée réelle, mise à
// jour à l'ouverture puis toutes les 10 minutes tant que l'écran est affiché.
// Ville et fuseau horaire : ceux du pays choisi (plus de Moroni en dur).
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const CLOCK_TICK_MS = 30 * 1000;

export default function WeatherWidget({ onPress }: { onPress?: () => void }) {
  const [temp, setTemp] = useState<number | null>(null);
  const [code, setCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const { t } = useTranslation();
  const { country, capital, formatTime } = useCountry();

  useEffect(() => {
    let cancelled = false;

    function loadWeather() {
      fetch(openMeteoUrl(capital.lat, capital.lng, country.timezone))
        .then((res) => res.json())
        .then((data) => {
          if (cancelled) return;
          setTemp(Math.round(data.current_weather.temperature));
          setCode(data.current_weather.weathercode);
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoading(false));
    }

    loadWeather();
    const weatherInterval = setInterval(loadWeather, REFRESH_INTERVAL_MS);
    const clockInterval = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => {
      cancelled = true;
      clearInterval(weatherInterval);
      clearInterval(clockInterval);
    };
  }, [country.id]);

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={colors.ocean} />
      </View>
    );
  }

  if (temp == null) return null;

  const { label, icon } = describeWeatherCode(code ?? 0, t);

  return (
    <Pressable style={styles.container} onPress={onPress}>
      <View style={styles.left}>
        <Text style={styles.icon}>{icon}</Text>
        <View>
          <Text style={styles.temp}>{temp}°</Text>
          <Text style={styles.label}>{label}</Text>
        </View>
      </View>
      <View style={styles.right}>
        <View style={styles.locationRow}>
          <Text style={styles.location}>📍 {capital.name}</Text>
          <Text style={styles.time}>· {formatTime(now)}</Text>
        </View>
        <Pressable hitSlop={8} onPress={onPress}>
          <Text style={styles.link}>{t('weather.seeFull')}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.white, marginHorizontal: 20, marginTop: 12,
    borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderColor: colors.line,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { fontSize: 26 },
  temp: { fontSize: 17, fontWeight: '800', color: colors.charcoal, lineHeight: 20 },
  label: { fontSize: 11, color: colors.slate, lineHeight: 14 },
  right: { alignItems: 'flex-end' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  location: { fontSize: 12, color: colors.charcoal, fontWeight: '700' },
  time: { fontSize: 11, color: colors.slate, fontWeight: '600' },
  link: { fontSize: 11, color: colors.gold, fontWeight: '700', marginTop: 3 },
});
