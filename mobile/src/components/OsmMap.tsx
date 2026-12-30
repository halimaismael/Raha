import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, PanResponder, Pressable, StyleSheet, LayoutChangeEvent, ViewStyle } from 'react-native';
import { colors } from '../theme/colors';

// Carte interactive sans clé API ni module natif : tuiles OpenStreetMap
// dessinées avec de simples <Image>. Glisser pour se
// déplacer, deux doigts pour zoomer, boutons +/-, toucher pour placer un point.
// Fonctionne donc dans l'APK actuel et se met à jour par mise à jour OTA.

export interface LatLng { lat: number; lng: number }
export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: 'pickup' | 'dropoff' | 'car' | 'bike' | 'moto' | 'me';
  selected?: boolean;
  label?: string;
}
export interface MapView2 {
  key: string; // changer la clé applique la vue
  center?: LatLng;
  zoom?: number;
  fit?: LatLng[];
  padding?: { top?: number; bottom?: number; left?: number; right?: number };
}

interface Props {
  style?: ViewStyle;
  markers?: MapMarker[];
  path?: LatLng[];
  pathColor?: string;
  view: MapView2;
  onPress?: (p: LatLng) => void;
  onMarkerPress?: (id: string) => void;
  showZoom?: boolean;
}

const TILE = 256;
const MIN_Z = 3;
const MAX_Z = 19;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Projection Web Mercator : coordonnées "monde" en pixels au zoom z
function project(p: LatLng, z: number) {
  const scale = TILE * 2 ** z;
  const sin = clamp(Math.sin((p.lat * Math.PI) / 180), -0.9999, 0.9999);
  return {
    x: ((p.lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}
function unproject(x: number, y: number, z: number): LatLng {
  const scale = TILE * 2 ** z;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

// Fournisseurs de tuiles gratuits sans clé : OpenStreetMap France d'abord (rues, quartiers et villes
// nommés à tous les niveaux de zoom), puis Esri en secours.
// (CARTO exige une clé ; tile.openstreetmap.org bloque les applications avec une erreur 403.)
function tileUrl(x: number, y: number, z: number, provider = 0) {
  if (provider === 0) {
    const s = ['a', 'b', 'c'][(x + y) % 3];
    return `https://${s}.tile.openstreetmap.fr/osmfr/${z}/${x}/${y}.png`;
  }
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
}

function Tile({ x, y, z, style }: { x: number; y: number; z: number; style: any }) {
  const [provider, setProvider] = useState(0);
  return (
    <Image
      source={{ uri: tileUrl(x, y, z, provider), headers: { 'User-Agent': 'RahaApp/1.0 (contact: raha.app)' } }}
      style={style}
      fadeDuration={0}
      onError={() => setProvider((p) => (p === 0 ? 1 : p))}
    />
  );
}

export default function OsmMap({ style, markers = [], path, pathColor = colors.ocean, view, onPress, onMarkerPress, showZoom = true }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<{ center: LatLng; zoom: number }>({ center: view.center || { lat: 0, lng: 20 }, zoom: view.zoom || 12 });

  // Références lues par le PanResponder (créé une seule fois)
  const camRef = useRef(cam);
  camRef.current = cam;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const propsRef = useRef({ onPress, onMarkerPress, markers });
  propsRef.current = { onPress, onMarkerPress, markers };
  const gesture = useRef({ start: cam, pinch: null as null | { d0: number; z0: number }, moved: false, t0: 0 });

  // Applique la vue demandée (centrage ou cadrage de plusieurs points)
  useEffect(() => {
    if (!size.w || !size.h) return;
    if (view.fit && view.fit.length) {
      const pad = { top: 40, bottom: 40, left: 40, right: 40, ...(view.padding || {}) };
      const availW = Math.max(60, size.w - pad.left - pad.right);
      const availH = Math.max(60, size.h - pad.top - pad.bottom);
      let zoom = MAX_Z;
      for (; zoom > MIN_Z; zoom -= 0.25) {
        const pts = view.fit.map((p) => project(p, zoom));
        const w = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
        const h = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
        if (w <= availW && h <= availH) break;
      }
      zoom = Math.min(zoom, view.fit.length === 1 ? 16 : MAX_Z - 1);
      const pts = view.fit.map((p) => project(p, zoom));
      const cx = (Math.max(...pts.map((p) => p.x)) + Math.min(...pts.map((p) => p.x))) / 2;
      const cy = (Math.max(...pts.map((p) => p.y)) + Math.min(...pts.map((p) => p.y))) / 2;
      // Le cadre utile est décalé par les marges (ex. la feuille du bas)
      const center = unproject(cx - (pad.left - pad.right) / 2, cy - (pad.top - pad.bottom) / 2, zoom);
      setCam({ center, zoom });
    } else if (view.center) {
      setCam({ center: view.center, zoom: view.zoom ?? camRef.current.zoom });
    }
  }, [view.key, size.w, size.h]);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      gesture.current = { start: camRef.current, pinch: null, moved: false, t0: Date.now() };
    },
    onPanResponderMove: (e, g) => {
      const touches = e.nativeEvent.touches;
      if (Math.abs(g.dx) + Math.abs(g.dy) > 8) gesture.current.moved = true;
      if (touches.length >= 2) {
        const d = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
        if (!gesture.current.pinch) gesture.current.pinch = { d0: d || 1, z0: camRef.current.zoom };
        else {
          const zoom = clamp(gesture.current.pinch.z0 + Math.log2(d / gesture.current.pinch.d0), MIN_Z, MAX_Z);
          setCam({ center: camRef.current.center, zoom });
        }
        gesture.current.moved = true;
        return;
      }
      if (gesture.current.pinch) return; // un doigt restant après un zoom : on attend le relâchement
      const s = gesture.current.start;
      const c = project(s.center, s.zoom);
      setCam({ center: unproject(c.x - g.dx, c.y - g.dy, s.zoom), zoom: s.zoom });
    },
    onPanResponderRelease: (e) => {
      const gs = gesture.current;
      if (gs.moved || Date.now() - gs.t0 > 500) return;
      const { locationX: x, locationY: y } = e.nativeEvent;
      const { w, h } = sizeRef.current;
      const cur = camRef.current;
      const c = project(cur.center, cur.zoom);
      // Un repère touché ?
      const hit = propsRef.current.markers.find((m) => {
        const p = project(m, cur.zoom);
        const sx = p.x - c.x + w / 2;
        const sy = p.y - c.y + h / 2;
        return Math.abs(sx - x) < 24 && Math.abs(sy - y) < 24;
      });
      if (hit && propsRef.current.onMarkerPress) { propsRef.current.onMarkerPress(hit.id); return; }
      if (propsRef.current.onPress) propsRef.current.onPress(unproject(c.x - w / 2 + x, c.y - h / 2 + y, cur.zoom));
    },
  }), []);

  function onLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 1 || Math.abs(height - size.h) > 1) setSize({ w: width, h: height });
  }

  const { w, h } = size;
  const zi = clamp(Math.round(cam.zoom), MIN_Z, MAX_Z); // niveau le plus proche : tuiles plus nettes
  const ts = TILE * 2 ** (cam.zoom - zi); // taille affichée d'une tuile
  const centerPx = project(cam.center, cam.zoom);
  const left = centerPx.x - w / 2;
  const top = centerPx.y - h / 2;
  const toScreen = (p: LatLng) => {
    const q = project(p, cam.zoom);
    return { x: q.x - left, y: q.y - top };
  };

  const tiles: React.ReactNode[] = [];
  if (w && h) {
    const n = 2 ** zi;
    const x0 = Math.floor(left / ts);
    const x1 = Math.floor((left + w) / ts);
    const y0 = Math.floor(top / ts);
    const y1 = Math.floor((top + h) / ts);
    for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = x0; tx <= x1; tx++) {
        const wrapped = ((tx % n) + n) % n;
        tiles.push(
          <Tile
            key={`${zi}/${tx}/${ty}`}
            x={wrapped} y={ty} z={zi}
            style={{ position: 'absolute', left: tx * ts - left, top: ty * ts - top, width: ts + 0.5, height: ts + 0.5 }}
          />,
        );
      }
    }
  }

  // Tracé : une suite de petits segments
  const segments: React.ReactNode[] = [];
  if (path && path.length > 1 && w) {
    const pts = path.map(toScreen);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.5) continue;
      if ((a.x < -200 && b.x < -200) || (a.x > w + 200 && b.x > w + 200) || (a.y < -200 && b.y < -200) || (a.y > h + 200 && b.y > h + 200)) continue;
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      segments.push(
        <View
          key={`s${i}`}
          style={{
            position: 'absolute', left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - 2.5, width: len + 1, height: 5,
            borderRadius: 3, backgroundColor: pathColor, transform: [{ rotate: `${angle}deg` }],
          }}
        />,
      );
    }
  }

  return (
    <View style={[styles.container, style]} onLayout={onLayout} {...pan.panHandlers}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles}
        {segments}
        {markers.map((m) => {
          const p = toScreen(m);
          if (p.x < -40 || p.y < -60 || p.x > w + 40 || p.y > h + 40) return null;
          return <MarkerView key={m.id} m={m} x={p.x} y={p.y} />;
        })}
      </View>
      <View style={styles.attributionWrap} pointerEvents="none"><Text style={styles.attribution}>© OpenStreetMap · Esri</Text></View>
      {showZoom && (
        <View style={styles.zoom}>
          <Pressable style={styles.zoomBtn} onPress={() => setCam((c) => ({ ...c, zoom: clamp(Math.round(c.zoom) + 1, MIN_Z, MAX_Z) }))}>
            <Text style={styles.zoomText}>+</Text>
          </Pressable>
          <Pressable style={styles.zoomBtn} onPress={() => setCam((c) => ({ ...c, zoom: clamp(Math.round(c.zoom) - 1, MIN_Z, MAX_Z) }))}>
            <Text style={styles.zoomText}>−</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function MarkerView({ m, x, y }: { m: MapMarker; x: number; y: number }) {
  if (m.kind === 'car' || m.kind === 'bike' || m.kind === 'moto') {
    const size = m.selected ? 40 : 32;
    return (
      <View style={[styles.car, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2 }, m.selected && styles.carSelected]}>
        <Text style={{ fontSize: m.selected ? 22 : 17 }}>{m.kind === 'bike' ? '🚲' : m.kind === 'moto' ? '🏍️' : '🚗'}</Text>
      </View>
    );
  }
  if (m.kind === 'me') {
    return (
      <View style={{ position: 'absolute', left: x - 14, top: y - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(108,60,233,0.2)', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: colors.ocean, borderWidth: 2, borderColor: '#fff' }} />
      </View>
    );
  }
  const color = m.kind === 'pickup' ? '#1FB85A' : colors.ocean;
  return (
    <View style={{ position: 'absolute', left: x - 70, top: y - 48, width: 140, alignItems: 'center' }}>
      {!!m.label && <Text style={styles.pinLabel} numberOfLines={1}>{m.label}</Text>}
      <View style={[styles.pin, { backgroundColor: color }]}><View style={styles.pinDot} /></View>
      <View style={[styles.pinTail, { borderTopColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#E9E6F0', overflow: 'hidden' },
  attributionWrap: { position: 'absolute', left: 6, bottom: 4 },
  attribution: { fontSize: 9, color: '#555', backgroundColor: 'rgba(255,255,255,0.7)', paddingHorizontal: 4, borderRadius: 3 },
  zoom: { position: 'absolute', right: 12, bottom: 24, gap: 6 },
  zoomBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 3 },
  zoomText: { fontSize: 22, color: colors.charcoal, marginTop: -2 },
  car: { position: 'absolute', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#C9BDF5', elevation: 3 },
  carSelected: { borderColor: colors.ocean, borderWidth: 3 },
  pin: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', elevation: 4 },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  pinTail: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -2 },
  pinLabel: { maxWidth: 140, fontSize: 11, fontWeight: '700', color: colors.charcoal, backgroundColor: '#fff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', marginBottom: 3 },
});
