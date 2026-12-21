import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, ScrollView, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, typography } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { describeWeatherCode, openMeteoUrl } from '../../utils/weather';
import i18n from '../../i18n';

export default function WeatherScreen({ navigation }: any) {
  const [current, setCurrent] = useState<{ temp: number; code: number } | null>(null);
  const [daily, setDaily] = useState<{ date: string; max: number; min: number; code: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();
  // Météo de la ville principale du pays choisi, dans son fuseau horaire
  const { country, capital, formatDate } = useCountry();

  useEffect(() => {
    fetch(openMeteoUrl(capital.lat, capital.lng, country.timezone, true))
      .then((res) => res.json())
      .then((data) => {
        setCurrent({ temp: Math.round(data.current_weather.temperature), code: data.current_weather.weathercode });
        const days = data.daily.time.map((date: string, i: number) => ({
          date,
          max: Math.round(data.daily.temperature_2m_max[i]),
          min: Math.round(data.daily.temperature_2m_min[i]),
          code: data.daily.weathercode[i],
        }));
        setDaily(days);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [country.id]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()}><Text style={styles.back}>{t('common.back')}</Text></Pressable>
        <Text style={typography.display}>{i18n.t('screens.meteo')}</Text>
        <Text style={typography.bodyMuted}>{country.flag} {country.name} · {capital.name}</Text>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.ocean} />
      ) : (
        <>
          {current && (
            <View style={styles.currentCard}>
              <Text style={styles.currentIcon}>{describeWeatherCode(current.code, t).icon}</Text>
              <Text style={styles.currentTemp}>{current.temp}°</Text>
              <Text style={styles.currentLabel}>{describeWeatherCode(current.code, t).label}</Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>{i18n.t('screens.meteoDeLaSemaine')}</Text>
          {daily.map((d, i) => {
            const { label, icon } = describeWeatherCode(d.code, t);
            // d.date est un jour local du pays ("YYYY-MM-DD") : affiché tel quel (midi UTC)
            const date = new Date(`${d.date}T12:00:00Z`);
            const dayLabel = i === 0 ? t('weather.today') : formatDate(date, { weekday: 'long', day: '2-digit', month: 'short' });
            return (
              <View key={d.date} style={styles.dayRow}>
                <Text style={styles.dayLabel}>{dayLabel}</Text>
                <Text style={styles.dayIcon}>{icon}</Text>
                <Text style={styles.dayCondition}>{label}</Text>
                <Text style={styles.dayTemp}>{d.max}° / {d.min}°</Text>
              </View>
            );
          })}

          {/* Site météo officiel, s'il est renseigné pour le pays */}
          {!!country.weatherUrl && (
            <Pressable style={styles.officialLink} onPress={() => Linking.openURL(country.weatherUrl!)}>
              <Text style={styles.officialLinkText}>{t('weather.officialLink', { context: country.id })}</Text>
              <Text style={styles.officialLinkUrl}>{country.weatherUrl}</Text>
            </Pressable>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 10 },
  back: { color: colors.ocean, fontWeight: '600', marginBottom: 14, fontSize: 15 },
  currentCard: { alignItems: 'center', marginTop: 20, marginBottom: 30 },
  currentIcon: { fontSize: 56 },
  currentTemp: { fontSize: 48, fontWeight: '800', color: colors.charcoal, marginTop: 6 },
  currentLabel: { fontSize: 15, color: colors.slate, marginTop: 2 },
  sectionTitle: { ...typography.h2, marginHorizontal: 20, marginBottom: 10 },
  dayRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, marginHorizontal: 20, marginBottom: 8, borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: colors.line },
  dayLabel: { flex: 1.3, fontSize: 13, fontWeight: '700', color: colors.charcoal, textTransform: 'capitalize' },
  dayIcon: { fontSize: 18, marginRight: 8 },
  dayCondition: { flex: 1.5, fontSize: 12, color: colors.slate },
  dayTemp: { fontSize: 13, fontWeight: '700', color: colors.charcoal },
  officialLink: { marginHorizontal: 20, marginTop: 18, padding: 16, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  officialLinkText: { fontSize: 13, fontWeight: '800', color: colors.gold },
  officialLinkUrl: { fontSize: 11, color: colors.slate, marginTop: 3 },
});
