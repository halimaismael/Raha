import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import { useNotifications } from '../../context/NotificationsContext';
import { useServices, AppService } from '../../constants/services';
import { useWeather } from '../../hooks/useWeather';
import { describeWeatherCode } from '../../utils/weather';
import { ServiceTile, SectionHeader, TileGrid, PromoBanner } from '../../components/maya';
import { MAYA_SERVICES, MAYA_HOME_KEYS } from '../../constants/mayaServices';

const APP_NAME = 'Raha';

// Offres du moment (exemple de contenu promotionnel)
const SCREEN_W = Dimensions.get('window').width;
const OFFER_CARD_W = (SCREEN_W - 40 - 12) / 2;
const OFFER_IMG_W = OFFER_CARD_W - 16;

const OFFERS = [
  { key: 'burger', image: require('../../../assets/maya/offre-burger.png'), discount: 30, price: '6,90 €', oldPrice: '9,90 €' },
  { key: 'poke', image: require('../../../assets/maya/offre-poke.png'), discount: 15, price: '10,90 €', oldPrice: '12,90 €' },
];

// Initiales de prénoms (lettre, fond, couleur de la lettre)
const TRUST_INITIALS: [string, string, string][] = [
  ['A', '#E9E2FF', '#5B2FD6'],
  ['M', '#FFE3EC', '#D6336C'],
  ['S', '#DDF1FF', '#1C7ED6'],
  ['K', '#E3F5E5', '#2B8A3E'],
  ['Y', '#FFEBD2', '#D9480F'],
];

export default function HomeScreenMaya({ navigation }: any) {
  const { t } = useTranslation();
  const { country, capital, formatDate, formatTime } = useCountry();
  const { unread } = useNotifications();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);
  const services = useServices();
  const { data: weather } = useWeather();

  function openService(item: AppService) {
    if (item.type === 'MAP') {
      navigation.navigate('MapExplore');
    } else if (item.type === 'BUS') {
      navigation.navigate('TripSearch', { type: 'BUS' });
    } else if (item.key === 'COURSES') {
      navigation.navigate('CoursesIntro', { purpose: item.purpose, title: item.title });
    } else if (item.key === 'LOCATION') {
      navigation.navigate('RentalIntro');
    } else if (item.key === 'MWANA') {
      navigation.navigate('MwanaForm', { purpose: item.purpose, title: item.title });
    } else if (item.type === 'VOITURE') {
      navigation.navigate('ChooseProvider', { purpose: item.purpose, title: item.title });
    } else {
      navigation.navigate('AgencyList', { type: item.type, purpose: item.purpose });
    }
  }

  const current = weather ? describeWeatherCode(weather.code, t) : null;

  // Services du design Raha (les 9 premiers ; « Tout voir » ouvre l'onglet Services)
  function openMaya(key: string) {
    const svc = MAYA_SERVICES[key];
    navigation.navigate(svc.route, { ...(svc.params || {}), key });
  }
  const tiles: React.ReactNode[] = MAYA_HOME_KEYS.map((key) => (
    <ServiceTile
      key={key}
      label={t(`maya.svc.${key}`)}
      image={MAYA_SERVICES[key].image}
      badge={MAYA_SERVICES[key].soon ? t('maya.soon') : undefined}
      onPress={() => openMaya(key)}
    />
  ));

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
      {/* Logo + notifications */}
      <View style={styles.topBar}>
        <View>
          <Image source={require('../../../assets/logo-raha.png')} style={styles.logo} resizeMode="contain" />
          {/* Heure exacte du pays choisi */}
          <View style={styles.clock}>
            <Ionicons name="time-outline" size={14} color={colors.ocean} />
            <Text style={styles.clockText}>{formatTime(now)} · {capital.name}</Text>
          </View>
        </View>
        <Pressable style={styles.bell} onPress={() => navigation.navigate('Notifications')}>
          <Ionicons name="notifications-outline" size={22} color={colors.charcoal} />
          {unread > 0 && <View style={styles.bellDot} />}
        </Pressable>
      </View>

      {/* Ville + météo du moment */}
      <View style={styles.cityRow}>
        <Pressable
          style={styles.cityPill}
          onPress={() => navigation.getParent()?.navigate('Compte', { screen: 'CountrySelect' })}
        >
          <Ionicons name="location" size={16} color={colors.ocean} />
          <Text style={styles.cityText} numberOfLines={1}>{capital.name}, {country.name}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.slate} />
        </Pressable>
        {weather && current && (
          <Pressable style={styles.weatherNow} onPress={() => navigation.navigate('Weather')}>
            <Text style={styles.weatherEmoji}>{current.icon}</Text>
            <View>
              <Text style={styles.weatherTemp}>{weather.temp}°C</Text>
              <Text style={styles.weatherLabel} numberOfLines={1}>{current.label}</Text>
            </View>
          </Pressable>
        )}
      </View>

      {/* Recherche */}
      <Pressable style={[styles.search, softShadow]} onPress={() => navigation.navigate('RideBooking')}>
        <Ionicons name="search" size={20} color={colors.ocean} />
        <Text style={styles.searchText}>{t('maya.whereTo')}</Text>
        <View style={styles.searchGo}><Ionicons name="arrow-forward" size={20} color={colors.white} /></View>
      </Pressable>

      {/* Services */}
      <SectionHeader
        title={t('maya.services')}
        action={t('maya.seeAll')}
        onAction={() => navigation.getParent()?.navigate('Services')}
      />
      <TileGrid columns={3}>{tiles}</TileGrid>

      {/* Prévisions météo de la semaine */}
      {weather && weather.daily.length > 0 && (
        <Pressable style={[styles.forecast, softShadow]} onPress={() => navigation.navigate('Weather')}>
          <View style={styles.forecastHeader}>
            <Text style={styles.forecastTitle}>🌤️  {t('maya.forecast')}</Text>
            <Text style={styles.forecastLink}>{t('maya.seeWeek')} ›</Text>
          </View>
          <View style={styles.forecastRow}>
            {weather.daily.slice(0, 7).map((d) => {
              const day = formatDate(new Date(`${d.date}T12:00:00Z`), { weekday: 'short' });
              return (
                <View key={d.date} style={styles.forecastDay}>
                  <Text style={styles.forecastDayName} numberOfLines={1}>{day.replace('.', '')}</Text>
                  <Text style={styles.forecastIcon}>{describeWeatherCode(d.code, t).icon}</Text>
                  <Text style={styles.forecastTemp}>{d.max}°/{d.min}°</Text>
                </View>
              );
            })}
          </View>
        </Pressable>
      )}

      {/* Bandeau livraison (Raha Express) */}
      <Text style={styles.orderHeading}>{t('maya.orderTitle', { app: APP_NAME })}  ›</Text>
      <PromoBanner image={require('../../../assets/maya/banner-repas.png')} ratio={1100 / 349} bg="#2B0E94" textWidth="54%" onPress={() => openMaya('REPAS')}>
        <Text style={styles.bTitle}>{t('maya.mealsTitle')}</Text>
        <Text style={styles.bText}>{t('maya.mealsText')}</Text>
        <View style={styles.bBtn}>
          <Text style={styles.bBtnText}>{t('maya.orderCta')}</Text>
          <Ionicons name="arrow-forward" size={12} color={colors.charcoal} />
        </View>
      </PromoBanner>

      {/* Restaurants partenaires */}
      <PromoBanner style={{ marginTop: 14 }} image={require('../../../assets/maya/banner-restaurants.png')} ratio={1100 / 384} bg="#3A15A3" textWidth="58%" onPress={() => openMaya('REPAS')}>
        <Text style={styles.bTitle}>{t('maya.restaurantsTitle')}</Text>
        <Text style={styles.bText}>{t('maya.restaurantsText')}</Text>
        <View style={styles.bBtn}>
          <Text style={styles.bBtnText}>{t('maya.explore')}</Text>
          <Ionicons name="arrow-forward" size={12} color={colors.charcoal} />
        </View>
      </PromoBanner>

      {/* Offres spéciales */}
      <SectionHeader title={t('maya.offersTitle')} action={t('maya.seeAllShort')} onAction={() => openMaya('REPAS')} />
      <View style={styles.offersRow}>
        {OFFERS.map((o) => (
          <Pressable key={o.key} style={[styles.offerCard, softShadow]} onPress={() => openMaya('REPAS')}>
            <View>
              <Image source={o.image} style={styles.offerImage} resizeMode="cover" />
              <View style={styles.offerBadge}><Text style={styles.offerBadgeText}>-{o.discount}%</Text></View>
            </View>
            <Text style={styles.offerName} numberOfLines={1}>{t(`maya.offer.${o.key}`)}</Text>
            <View style={styles.offerPriceRow}>
              <Text style={styles.offerPrice}>{o.price}</Text>
              <Text style={styles.offerOld}>{o.oldPrice}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      {/* Pourquoi choisir Raha ? */}
      <Text style={styles.whyTitle}>{t('maya.why', { app: APP_NAME })}</Text>
      <View style={styles.whyRow}>
        {([
          ['flash', t('maya.fast')],
          ['shield-checkmark', t('maya.safe')],
          ['star', t('maya.cheap')],
          ['headset', t('maya.support')],
        ] as const).map(([icon, label]) => (
          <View key={label} style={[styles.whyChip, softShadow]}>
            <Ionicons name={icon} size={24} color={colors.ocean} />
            <Text style={styles.whyLabel} numberOfLines={2}>{label}</Text>
          </View>
        ))}
      </View>

      {/* Ils nous font confiance */}
      <Text style={styles.whyTitle}>{t('maya.trust')}</Text>
      <View style={styles.trustRow}>
        <View style={styles.trustAvatars}>
          {TRUST_INITIALS.map(([letter, bg, fg]) => (
            <View key={letter} style={[styles.trustAvatar, { backgroundColor: bg }]}>
              <Text style={[styles.trustLetter, { color: fg }]}>{letter}</Text>
            </View>
          ))}
        </View>
        <Pressable style={styles.trustCount} onPress={() => navigation.navigate('Reviews')}>
          <Text style={styles.trustCountNumber}>+1M</Text>
          <Text style={styles.trustCountLabel} numberOfLines={1}>{t('maya.users')}</Text>
        </Pressable>
      </View>

      {/* Explorer la ville */}
      <Pressable style={styles.explore} onPress={() => navigation.navigate('MapExplore')}>
        <Text style={styles.explorePin}>📍</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.exploreTitle}>{t('maya.exploreTitle', { app: APP_NAME })}</Text>
          <Text style={styles.exploreText}>{t('maya.exploreText')}</Text>
          <View style={styles.exploreBtn}>
            <Text style={styles.exploreBtnText}>{t('maya.start')}</Text>
            <Ionicons name="arrow-forward" size={13} color={colors.white} />
          </View>
        </View>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 54, paddingBottom: 6 },
  logo: { width: 124, height: 32 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  clockText: { fontSize: 12, fontWeight: '700', color: colors.slate },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...softShadow },
  bellDot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.white },

  cityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 6 },
  cityPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, maxWidth: '58%', borderWidth: 1, borderColor: colors.line },
  cityText: { fontSize: 13, fontWeight: '700', color: colors.charcoal, flexShrink: 1 },
  weatherNow: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '40%' },
  weatherEmoji: { fontSize: 34 },
  weatherTemp: { fontSize: 22, fontWeight: '800', color: colors.charcoal, lineHeight: 26 },
  weatherLabel: { fontSize: 10.5, color: colors.slate },

  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, marginHorizontal: 20, marginTop: 16, borderRadius: radius.pill, paddingLeft: 18, paddingRight: 6, height: 58 },
  searchText: { flex: 1, fontSize: 15.5, fontWeight: '600', color: colors.charcoal },
  searchGo: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.ocean, alignItems: 'center', justifyContent: 'center' },

  forecast: { backgroundColor: colors.white, marginHorizontal: 20, marginTop: 8, borderRadius: radius.lg, padding: 14 },
  forecastHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  forecastTitle: { fontSize: 13.5, fontWeight: '800', color: colors.charcoal },
  forecastLink: { fontSize: 11.5, fontWeight: '700', color: colors.ocean },
  forecastRow: { flexDirection: 'row', justifyContent: 'space-between' },
  forecastDay: { flex: 1, alignItems: 'center' },
  forecastDayName: { fontSize: 11, fontWeight: '700', color: colors.charcoal, textTransform: 'capitalize' },
  forecastIcon: { fontSize: 20, marginVertical: 5 },
  forecastTemp: { fontSize: 9.5, color: colors.slate, fontWeight: '600' },

  trustRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 10 },
  trustAvatars: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  trustAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
  trustLetter: { fontSize: 17, fontWeight: '800' },
  trustCount: { width: 76, height: 50, backgroundColor: colors.lavender, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  trustCountNumber: { fontSize: 15, fontWeight: '800', color: colors.ocean },
  trustCountLabel: { fontSize: 9.5, fontWeight: '700', color: colors.ocean },
  offersRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, justifyContent: 'space-between' },
  offerCard: { width: OFFER_CARD_W, backgroundColor: colors.white, borderRadius: radius.lg, padding: 8, paddingBottom: 12 },
  offerImage: { width: OFFER_IMG_W, height: OFFER_IMG_W / 1.75, borderRadius: radius.md },
  offerBadge: { position: 'absolute', top: 8, left: 8, backgroundColor: colors.ocean, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  offerBadgeText: { fontSize: 11.5, fontWeight: '800', color: colors.white },
  offerName: { fontSize: 14, fontWeight: '800', color: colors.charcoal, marginTop: 10, marginHorizontal: 4 },
  offerPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4, marginHorizontal: 4 },
  offerPrice: { fontSize: 15, fontWeight: '800', color: colors.ocean },
  offerOld: { fontSize: 12, color: colors.slate, textDecorationLine: 'line-through' },
  orderHeading: { fontSize: 15, fontWeight: '800', color: colors.charcoal, marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  bTitle: { fontSize: 15.5, fontWeight: '800', color: colors.white, lineHeight: 19 },
  bText: { fontSize: 11.5, color: colors.white, opacity: 0.92, marginTop: 4, lineHeight: 15 },
  bBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 13, paddingVertical: 7, marginTop: 10 },
  bBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.charcoal },

  whyTitle: { fontSize: 22, fontWeight: '800', color: colors.charcoal, marginHorizontal: 20, marginTop: 26, marginBottom: 12 },
  whyRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 18 },
  whyChip: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4, gap: 8, minHeight: 86 },
  whyLabel: { fontSize: 11.5, fontWeight: '700', color: colors.charcoal, textAlign: 'center' },

  explore: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.lavender, marginHorizontal: 20, marginTop: 24, borderRadius: radius.lg, padding: 20, gap: 14 },
  explorePin: { fontSize: 60 },
  exploreTitle: { fontSize: 17, fontWeight: '800', color: colors.charcoal, lineHeight: 22 },
  exploreText: { fontSize: 12, color: colors.slate, marginTop: 4 },
  exploreBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.ocean, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, marginTop: 12 },
  exploreBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.white },
});
