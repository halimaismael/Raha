import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, TextInput, ScrollView, ActivityIndicator, Modal, Switch, KeyboardAvoidingView, Platform, Alert, Keyboard,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radius, softShadow } from '../../theme/colors';
import { useCountry } from '../../context/CountryContext';
import OsmMap, { MapMarker, LatLng } from '../../components/OsmMap';
import { ridesApi, RidePoint, RideNeeds } from '../../services/rides';
import { searchPlaces, placeName, PlaceResult } from '../../services/places';

// « Où allez-vous ? » : départ, destination, jour, heure, passagers et
// détails particuliers (handicap, animal, bagages), puis recherche de chauffeurs.

type Field = 'pickup' | 'dropoff';

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function pad(n: number) { return String(n).padStart(2, '0'); }
// Réservation à l'avance : premier créneau libre (dans au moins 30 min, par quarts d'heure)
function nextReserveSlot() {
  const d = new Date(Date.now() + 30 * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const offset = startOfDay(d).getTime() > startOfDay(new Date()).getTime() ? 1 : 0;
  return { offset, slot: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

export default function RideBookingScreen({ navigation, route }: any) {
  const { t, i18n } = useTranslation();
  const { country } = useCountry();
  // mode : 'RESERVE' (Réserver : trajet programmé) | 'ELLES' (Raha Elles) | rien (course immédiate)
  const mode: string | undefined = route?.params?.mode;
  const reserve = mode === 'RESERVE';
  const elles = mode === 'ELLES';
  const heading = reserve ? 'Réserver un trajet' : elles ? 'Raha Elles' : t('maya.book.title');

  const [pickup, setPickup] = useState<RidePoint | null>(null);
  const [dropoff, setDropoff] = useState<RidePoint | null>(null);
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  const [active, setActive] = useState<Field>('dropoff');
  const [mapPick, setMapPick] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(true);

  const [dayOffset, setDayOffset] = useState(() => (reserve ? nextReserveSlot().offset : 0));
  const [slot, setSlot] = useState<string | null>(() => (reserve ? nextReserveSlot().slot : null)); // "HH:MM" ou null = maintenant
  const [passengers, setPassengers] = useState(1);
  const [needs, setNeeds] = useState<RideNeeds>(elles ? { elles: true } : {});
  const [dateModal, setDateModal] = useState(false);
  const [timeModal, setTimeModal] = useState(false);
  const [detailsModal, setDetailsModal] = useState(false);
  const [mapView, setMapView] = useState({ key: 'init', center: { lat: country.map.latitude, lng: country.map.longitude }, zoom: 13 });
  const [checking, setChecking] = useState(false);

  // Course déjà en cours : on va directement au suivi
  useFocusEffect(useCallback(() => {
    ridesApi.active().then((ride) => {
      if (ride) navigation.replace('RideTracking', { rideId: ride.id });
    }).catch(() => {});
  }, [navigation]));

  // Position actuelle comme départ
  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocating(false); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setMe(point);
      const name = (await placeName(point.lat, point.lng)) || t('maya.book.myPosition');
      setPickup({ ...point, name });
      setPickupText(t('maya.book.myPosition'));
      setMapView({ key: `me${Date.now()}`, center: point, zoom: 15 });
    } catch { /* l'utilisatrice saisit son départ */ }
    setLocating(false);
  }, [t]);
  useEffect(() => { locate(); }, []);

  // Suggestions d'adresses pendant la saisie
  useEffect(() => {
    const text = active === 'pickup' ? pickupText : dropoffText;
    if (mapPick || text.trim().length < 3 || (active === 'pickup' && pickup && text === t('maya.book.myPosition'))) { setSuggestions([]); return undefined; }
    const known = active === 'pickup' ? pickup?.name : dropoff?.name;
    if (known && text === known) { setSuggestions([]); return undefined; }
    let cancelled = false;
    setSearching(true);
    const id = setTimeout(async () => {
      const near = me || { lat: country.map.latitude, lng: country.map.longitude };
      const res = await searchPlaces(text, country.id, near);
      if (!cancelled) { setSuggestions(res); setSearching(false); }
    }, 500);
    return () => { cancelled = true; clearTimeout(id); setSearching(false); };
  }, [pickupText, dropoffText, active, mapPick]);

  function choose(place: PlaceResult) {
    const point = { lat: place.lat, lng: place.lng, name: place.name };
    if (active === 'pickup') { setPickup(point); setPickupText(place.name); setActive('dropoff'); }
    else { setDropoff(point); setDropoffText(place.name); }
    setSuggestions([]);
    Keyboard.dismiss();
    setMapView({ key: `p${Date.now()}`, center: { lat: place.lat, lng: place.lng }, zoom: 15 });
  }

  async function onMapPress(p: LatLng) {
    if (!mapPick) return;
    const field = active;
    const provisional = `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
    const point = { lat: p.lat, lng: p.lng, name: provisional };
    if (field === 'pickup') { setPickup(point); setPickupText(provisional); } else { setDropoff(point); setDropoffText(provisional); }
    const name = await placeName(p.lat, p.lng);
    if (name) {
      if (field === 'pickup') { setPickup({ ...point, name }); setPickupText(name); } else { setDropoff({ ...point, name }); setDropoffText(name); }
    }
    setMapPick(false);
  }

  // Cadre la carte sur départ + destination
  useEffect(() => {
    if (pickup && dropoff) {
      setMapView({ key: `fit${pickup.lat}${dropoff.lat}${dropoff.lng}`, fit: [pickup, dropoff] } as any);
    }
  }, [pickup?.lat, pickup?.lng, dropoff?.lat, dropoff?.lng]);

  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = [];
    if (me) m.push({ id: 'me', kind: 'me', lat: me.lat, lng: me.lng });
    if (pickup) m.push({ id: 'pickup', kind: 'pickup', lat: pickup.lat, lng: pickup.lng });
    if (dropoff) m.push({ id: 'dropoff', kind: 'dropoff', lat: dropoff.lat, lng: dropoff.lng });
    return m;
  }, [me, pickup, dropoff]);

  // ---- Jour et heure ----
  const days = useMemo(() => {
    const base = startOfDay(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base); d.setDate(d.getDate() + i);
      let label = d.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
      if (i === 0) label = t('maya.book.today');
      if (i === 1) label = t('maya.book.tomorrow');
      return { offset: i, label, date: d };
    });
  }, [i18n.language, t]);

  const slots = useMemo(() => {
    const out: string[] = [];
    const now = new Date();
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 15) {
        if (dayOffset === 0 && (h * 60 + m) < now.getHours() * 60 + now.getMinutes() + 20) continue;
        out.push(`${pad(h)}:${pad(m)}`);
      }
    }
    return out;
  }, [dayOffset, dateModal, timeModal]);

  const scheduledAt = useMemo(() => {
    if (!slot) return null;
    const d = new Date(days[dayOffset].date);
    const [h, m] = slot.split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d;
  }, [slot, dayOffset, days]);

  const dayLabel = days[dayOffset].label.length > 14 ? days[dayOffset].date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }) : days[dayOffset].label;
  const timeLabel = slot || t('maya.book.now');

  const optionsCount = (needs.accessibility ? 1 : 0) + (needs.wheelchair ? 1 : 0) + (needs.pet ? 1 : 0) + (needs.luggage ? 1 : 0) + (needs.note ? 1 : 0);

  async function search() {
    if (!pickup) { Alert.alert(t('maya.book.title'), t('maya.book.needPickup')); return; }
    if (!dropoff) { Alert.alert(t('maya.book.title'), t('maya.book.needDestination')); return; }
    if (reserve && !scheduledAt) { Alert.alert(heading, 'Choisissez le jour et l’heure de votre trajet.'); return; }
    setChecking(true);
    navigation.navigate('RideProposals', {
      pickup, dropoff, passengers, needs, scheduledAt: scheduledAt ? scheduledAt.toISOString() : null,
    });
    setTimeout(() => setChecking(false), 600);
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.mapWrap}>
        <OsmMap style={StyleSheet.absoluteFillObject} markers={markers} view={mapView as any} onPress={onMapPress} />
        <Pressable style={[styles.roundBtn, { left: 16 }]} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.charcoal} />
        </Pressable>
        <Pressable style={[styles.roundBtn, { right: 16 }]} onPress={locate}>
          <Ionicons name="navigate" size={20} color={colors.ocean} />
        </Pressable>
        {mapPick && <View style={styles.mapHint}><Text style={styles.mapHintText}>{t('maya.book.tapMap')}</Text></View>}
      </View>

      <View style={styles.sheet}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
          <View style={styles.handle} />
          <Text style={styles.title}>{heading}</Text>
          {elles && (
            <View style={styles.ellesBanner}>
              <Ionicons name="shield-checkmark" size={20} color={colors.ocean} />
              <Text style={styles.ellesText}>Trajets avec les chauffeuses du programme Raha Elles. Immédiat ou programmé à l’avance.</Text>
            </View>
          )}
          {reserve && (
            <Text style={styles.hintText}>Choisissez le jour et l’heure : un chauffeur confirme votre trajet avant le départ.</Text>
          )}
          {(reserve || elles) && (
            <Pressable style={styles.calLink} onPress={() => navigation.navigate('RideCalendar')}>
              <Ionicons name="calendar" size={16} color={colors.ocean} />
              <Text style={styles.calLinkText}>Mes trajets programmés</Text>
            </Pressable>
          )}

          {/* Départ */}
          <View style={[styles.field, active === 'pickup' && styles.fieldActive]}>
            <View style={[styles.dot, { backgroundColor: '#1FB85A' }]} />
            <TextInput
              style={styles.fieldInput}
              value={pickupText}
              placeholder={t('maya.book.departurePlaceholder')}
              placeholderTextColor={colors.slate}
              onFocus={() => { setActive('pickup'); setMapPick(false); }}
              onChangeText={(v) => { setPickupText(v); if (pickup) setPickup(null); }}
            />
            <Pressable onPress={locate} hitSlop={10}>
              {locating ? <ActivityIndicator size="small" color={colors.ocean} /> : <Ionicons name="locate" size={22} color={colors.charcoal} />}
            </Pressable>
          </View>

          {/* Destination */}
          <View style={[styles.field, styles.fieldDest, active === 'dropoff' && styles.fieldActive]}>
            <Ionicons name="location" size={20} color={colors.ocean} />
            <TextInput
              style={styles.fieldInput}
              value={dropoffText}
              placeholder={t('maya.book.destination')}
              placeholderTextColor={colors.slate}
              onFocus={() => { setActive('dropoff'); setMapPick(false); }}
              onChangeText={(v) => { setDropoffText(v); if (dropoff) setDropoff(null); }}
            />
            {searching ? <ActivityIndicator size="small" color={colors.ocean} /> : <Ionicons name="search" size={20} color={colors.slate} />}
          </View>

          <Pressable style={styles.pickMap} onPress={() => { Keyboard.dismiss(); setSuggestions([]); setMapPick((v) => !v); }}>
            <Ionicons name="map-outline" size={16} color={colors.ocean} />
            <Text style={styles.pickMapText}>{t('maya.book.pickOnMap')}</Text>
          </Pressable>

          {suggestions.length > 0 && (
            <View style={styles.suggestions}>
              {suggestions.map((s, i) => (
                <Pressable key={`${s.lat}-${s.lng}-${i}`} style={styles.suggestion} onPress={() => choose(s)}>
                  <Ionicons name="location-outline" size={18} color={colors.slate} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestionTitle} numberOfLines={1}>{s.name}</Text>
                    {!!s.detail && <Text style={styles.suggestionDetail} numberOfLines={1}>{s.detail}</Text>}
                  </View>
                </Pressable>
              ))}
            </View>
          )}
          {!searching && suggestions.length === 0 && (active === 'pickup' ? pickupText : dropoffText).trim().length >= 3 && false && (
            <Text style={styles.noResult}>{t('maya.book.noResult')}</Text>
          )}

          {/* Jour et heure */}
          <View style={styles.row}>
            <Pressable style={[styles.chip, { flex: 1 }]} onPress={() => setDateModal(true)}>
              <Ionicons name="calendar-outline" size={20} color={colors.ocean} />
              <Text style={styles.chipText} numberOfLines={1}>{dayLabel}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.charcoal} />
            </Pressable>
            <Pressable style={[styles.chip, { flex: 1 }]} onPress={() => setTimeModal(true)}>
              <Ionicons name="time-outline" size={20} color={colors.ocean} />
              <Text style={styles.chipText} numberOfLines={1}>{timeLabel}</Text>
              <Ionicons name="chevron-down" size={16} color={colors.charcoal} />
            </Pressable>
          </View>

          {/* Passagers */}
          <Text style={styles.sectionLabel}>{t('maya.book.passengers')}</Text>
          <View style={styles.passengers}>
            <Ionicons name="person" size={22} color={colors.charcoal} />
            <Text style={styles.passengersText}>{t(passengers === 1 ? 'maya.book.person_one' : 'maya.book.person_other', { count: passengers })}</Text>
            <Pressable style={[styles.stepBtn, passengers <= 1 && { opacity: 0.4 }]} onPress={() => setPassengers((n) => Math.max(1, n - 1))} disabled={passengers <= 1}>
              <Ionicons name="remove" size={20} color={colors.slate} />
            </Pressable>
            <Pressable style={[styles.stepBtn, { backgroundColor: colors.lavender }, passengers >= 4 && { opacity: 0.4 }]} onPress={() => setPassengers((n) => Math.min(4, n + 1))} disabled={passengers >= 4}>
              <Ionicons name="add" size={20} color={colors.ocean} />
            </Pressable>
          </View>

          {/* Autres détails */}
          <Pressable style={styles.moreRow} onPress={() => setDetailsModal(true)}>
            <Ionicons name="options-outline" size={22} color={colors.ocean} />
            <View style={{ flex: 1 }}>
              <Text style={styles.moreTitle}>{t('maya.book.more')}</Text>
              <Text style={styles.moreHint} numberOfLines={1}>{optionsCount ? t('maya.book.options', { count: optionsCount }) : t('maya.book.moreHint')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.slate} />
          </Pressable>
        </ScrollView>

        <Pressable style={[styles.cta, checking && { opacity: 0.7 }]} onPress={search} disabled={checking}>
          <Text style={styles.ctaText}>{reserve ? 'Choisir un chauffeur' : t('maya.book.search')}</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </Pressable>
      </View>

      {/* Choix du jour */}
      <Modal visible={dateModal} transparent animationType="slide" onRequestClose={() => setDateModal(false)}>
        <Pressable style={styles.backdrop} onPress={() => setDateModal(false)} />
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{t('maya.book.chooseDate')}</Text>
          {days.map((d) => (
            <Pressable key={d.offset} style={[styles.listRow, d.offset === dayOffset && styles.listRowOn]} onPress={() => { setDayOffset(d.offset); if (slot && d.offset === 0 && slot < `${pad(new Date().getHours())}:${pad(new Date().getMinutes() + 20)}`) setSlot(reserve ? nextReserveSlot().slot : null); setDateModal(false); }}>
              <Text style={[styles.listText, d.offset === dayOffset && { color: colors.ocean, fontWeight: '800' }]}>{d.label}</Text>
              {d.offset === dayOffset && <Ionicons name="checkmark" size={20} color={colors.ocean} />}
            </Pressable>
          ))}
        </View>
      </Modal>

      {/* Choix de l'heure */}
      <Modal visible={timeModal} transparent animationType="slide" onRequestClose={() => setTimeModal(false)}>
        <Pressable style={styles.backdrop} onPress={() => setTimeModal(false)} />
        <View style={[styles.modal, { maxHeight: '70%' }]}>
          <Text style={styles.modalTitle}>{t('maya.book.chooseTime')}</Text>
          <ScrollView contentContainerStyle={styles.slots}>
            {dayOffset === 0 && !reserve && (
              <Pressable style={[styles.slot, styles.slotWide, !slot && styles.slotOn]} onPress={() => { setSlot(null); setTimeModal(false); }}>
                <Text style={[styles.slotText, !slot && { color: '#fff' }]}>{t('maya.book.now')}</Text>
              </Pressable>
            )}
            {slots.map((s) => (
              <Pressable key={s} style={[styles.slot, slot === s && styles.slotOn]} onPress={() => { setSlot(s); setTimeModal(false); }}>
                <Text style={[styles.slotText, slot === s && { color: '#fff' }]}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* Autres détails */}
      <Modal visible={detailsModal} transparent animationType="slide" onRequestClose={() => setDetailsModal(false)}>
        <Pressable style={styles.backdrop} onPress={() => setDetailsModal(false)} />
        <View style={[styles.modal, { maxHeight: '88%' }]}>
          <Text style={styles.modalTitle}>{t('maya.book.detailsTitle')}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>♿ {t('maya.book.accessibility')}</Text>
                <Text style={styles.switchHint}>{t('maya.book.accessibilityHint')}</Text>
              </View>
              <Switch value={!!needs.accessibility} onValueChange={(v) => setNeeds((n) => ({ ...n, accessibility: v, wheelchair: v ? n.wheelchair : false }))} trackColor={{ true: colors.ocean }} />
            </View>
            {needs.accessibility && (
              <View style={styles.switchRow}>
                <Text style={[styles.switchTitle, { flex: 1 }]}>🦽 {t('maya.book.wheelchair')}</Text>
                <Switch value={!!needs.wheelchair} onValueChange={(v) => setNeeds((n) => ({ ...n, wheelchair: v }))} trackColor={{ true: colors.ocean }} />
              </View>
            )}

            <View style={styles.switchRow}>
              <Text style={[styles.switchTitle, { flex: 1 }]}>🐾 {t('maya.book.pet')}</Text>
              <Switch value={!!needs.pet} onValueChange={(v) => setNeeds((n) => ({ ...n, pet: v ? { type: 'dog', size: 'small' } : null }))} trackColor={{ true: colors.ocean }} />
            </View>
            {needs.pet && (
              <View style={{ marginBottom: 10 }}>
                <View style={styles.pills}>
                  {([['dog', 'petDog'], ['cat', 'petCat'], ['other', 'petOther']] as const).map(([k, label]) => (
                    <Pressable key={k} style={[styles.pill, needs.pet?.type === k && styles.pillOn]} onPress={() => setNeeds((n) => ({ ...n, pet: { type: k, size: n.pet?.size || 'small' } }))}>
                      <Text style={[styles.pillText, needs.pet?.type === k && { color: '#fff' }]}>{t(`maya.book.${label}`)}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.pills}>
                  {([['small', 'sizeSmall'], ['medium', 'sizeMedium'], ['large', 'sizeLarge']] as const).map(([k, label]) => (
                    <Pressable key={k} style={[styles.pill, needs.pet?.size === k && styles.pillOn]} onPress={() => setNeeds((n) => ({ ...n, pet: { type: n.pet?.type || 'dog', size: k } }))}>
                      <Text style={[styles.pillText, needs.pet?.size === k && { color: '#fff' }]}>{t(`maya.book.${label}`)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.switchRow}>
              <Text style={[styles.switchTitle, { flex: 1 }]}>🧳 {t('maya.book.luggage')}</Text>
              <Pressable style={styles.stepBtn} onPress={() => setNeeds((n) => ({ ...n, luggage: Math.max(0, (n.luggage || 0) - 1) }))}>
                <Ionicons name="remove" size={20} color={colors.slate} />
              </Pressable>
              <Text style={styles.luggageCount}>{needs.luggage || 0}</Text>
              <Pressable style={[styles.stepBtn, { backgroundColor: colors.lavender }]} onPress={() => setNeeds((n) => ({ ...n, luggage: Math.min(6, (n.luggage || 0) + 1) }))}>
                <Ionicons name="add" size={20} color={colors.ocean} />
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>{t('maya.book.noteLabel')}</Text>
            <TextInput
              style={styles.note}
              value={needs.note || ''}
              onChangeText={(v) => setNeeds((n) => ({ ...n, note: v }))}
              placeholder={t('maya.book.notePlaceholder')}
              placeholderTextColor={colors.slate}
              maxLength={300}
              multiline
            />
          </ScrollView>
          <Pressable style={styles.cta} onPress={() => setDetailsModal(false)}>
            <Text style={styles.ctaText}>{t('maya.book.validate')}</Text>
          </Pressable>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  mapWrap: { height: '34%' },
  roundBtn: { position: 'absolute', top: 48, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  mapHint: { position: 'absolute', bottom: 28, alignSelf: 'center', backgroundColor: colors.charcoal, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  mapHintText: { color: '#fff', fontWeight: '700', fontSize: 12.5 },
  sheet: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -26, paddingHorizontal: 18, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '800', color: colors.charcoal, marginBottom: 14 },
  ellesBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.lavender, borderRadius: 16, padding: 12, marginBottom: 12 },
  ellesText: { flex: 1, fontSize: 12.5, lineHeight: 17, color: colors.charcoal, fontWeight: '600' },
  hintText: { fontSize: 13, color: colors.slate, marginTop: -6, marginBottom: 10, lineHeight: 18 },
  calLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 12 },
  calLinkText: { color: colors.ocean, fontWeight: '800', fontSize: 13 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 16, height: 52, backgroundColor: '#fff' },
  fieldDest: { marginTop: 10, backgroundColor: colors.lavenderSoft },
  fieldActive: { borderColor: colors.ocean },
  fieldInput: { flex: 1, fontSize: 15.5, fontWeight: '600', color: colors.charcoal, paddingVertical: 0 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  pickMap: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 8, paddingVertical: 4 },
  pickMapText: { color: colors.ocean, fontWeight: '700', fontSize: 13 },
  suggestions: { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, marginTop: 4, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.sand },
  suggestionTitle: { fontSize: 14.5, fontWeight: '700', color: colors.charcoal },
  suggestionDetail: { fontSize: 12, color: colors.slate, marginTop: 1 },
  noResult: { color: colors.slate, textAlign: 'center', marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 14, height: 50, backgroundColor: '#fff' },
  chipText: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.charcoal },
  sectionLabel: { fontSize: 17, fontWeight: '800', color: colors.charcoal, marginTop: 16, marginBottom: 8 },
  passengers: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 16, height: 54 },
  passengersText: { flex: 1, fontSize: 15.5, fontWeight: '700', color: colors.charcoal },
  stepBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 14, borderRadius: 18, backgroundColor: colors.lavenderSoft },
  moreTitle: { fontSize: 15, fontWeight: '800', color: colors.charcoal },
  moreHint: { fontSize: 12.5, color: colors.slate, marginTop: 1 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.ocean, borderRadius: 28, height: 58, marginTop: 8, marginBottom: 14 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,10,50,0.45)' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.charcoal, marginBottom: 12 },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14 },
  listRowOn: { backgroundColor: colors.lavenderSoft },
  listText: { fontSize: 16, color: colors.charcoal, textTransform: 'capitalize' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 10 },
  slot: { width: '22.5%', alignItems: 'center', paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  slotWide: { width: '100%' },
  slotOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  slotText: { fontSize: 15, fontWeight: '700', color: colors.charcoal },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  switchTitle: { fontSize: 15, fontWeight: '700', color: colors.charcoal },
  switchHint: { fontSize: 12, color: colors.slate, marginTop: 2 },
  pills: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  pill: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  pillText: { fontSize: 14, fontWeight: '700', color: colors.charcoal },
  luggageCount: { minWidth: 22, textAlign: 'center', fontSize: 16, fontWeight: '800', color: colors.charcoal },
  note: { borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 12, minHeight: 70, textAlignVertical: 'top', fontSize: 15, color: colors.charcoal, marginBottom: 10 },
});
