import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius } from '../theme';
import { Header } from '../components/ui';
import { ridesApi, getMe, money, Earnings, Me } from '../services/rides';

const RANGES = [{ d: 1, l: "Aujourd'hui" }, { d: 7, l: '7 jours' }, { d: 30, l: '30 jours' }];

export default function WalletScreen() {
  const [days, setDays] = useState(7);
  const [e, setE] = useState<Earnings | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  useFocusEffect(useCallback(() => { getMe().then(setMe).catch(() => {}); }, []));
  useFocusEffect(useCallback(() => { setE(null); ridesApi.earnings(days).then(setE).catch(() => {}); }, [days]));
  const dec = me?.currencyDecimals ?? 0;
  const cur = e?.currency || me?.currency || '';
  return (
    <View style={s.container}>
      <Header title="Portefeuille" />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
        <View style={s.tabs}>
          {RANGES.map((r) => (
            <Pressable key={r.d} style={[s.tab, days === r.d && s.tabOn]} onPress={() => setDays(r.d)}><Text style={[s.tabText, days === r.d && { color: '#fff' }]}>{r.l}</Text></Pressable>
          ))}
        </View>
        <View style={s.hero}>
          <Text style={s.heroLabel}>Gains nets</Text>
          <Text style={s.heroVal}>{e ? money(e.net, cur, dec) : '…'}</Text>
          <Text style={s.heroSub}>{e ? `${e.rides} course${e.rides > 1 ? 's' : ''} · ${String(e.distanceKm).replace('.', ',')} km` : ''}</Text>
        </View>
        <View style={s.row}><Text style={s.rl}>Montant des courses</Text><Text style={s.rv}>{e ? money(e.gross, cur, dec) : '…'}</Text></View>
        <View style={s.row}><Text style={s.rl}>Commission Raha ({e?.commissionPercent ?? '—'} %)</Text><Text style={[s.rv, { color: colors.danger }]}>{e ? `− ${money(e.commission, cur, dec)}` : '…'}</Text></View>
        <View style={s.row}><Text style={[s.rl, { fontWeight: '800' }]}>Gains nets</Text><Text style={[s.rv, { color: colors.success }]}>{e ? money(e.net, cur, dec) : '…'}</Text></View>
        <Text style={s.note}>Les courses sont payées en espèces à bord : vous gardez le montant encaissé, Raha prélève sa commission.</Text>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  tabs: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.pill },
  tabOn: { backgroundColor: colors.primary },
  tabText: { fontWeight: '800', color: colors.muted, fontSize: 13.5 },
  hero: { backgroundColor: colors.onyx, borderRadius: radius.lg, padding: 22, marginVertical: 16, alignItems: 'center' },
  heroLabel: { color: '#CFC8EA', fontSize: 14 },
  heroVal: { color: '#fff', fontSize: 32, fontWeight: '800', marginTop: 6 },
  heroSub: { color: '#CFC8EA', marginTop: 6, fontSize: 13.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 8 },
  rl: { color: colors.ink, fontSize: 15, flex: 1 },
  rv: { fontWeight: '800', color: colors.ink, fontSize: 15 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 10 },
});
