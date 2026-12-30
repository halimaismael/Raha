// Deux identités visuelles, choisies selon le pays de l'usager :
//  - Comores (KM)      : palette d'origine « océan Indien » (vert-bleu, or, sable)
//  - tous les autres   : design « Raha » (violet doux, fonds lavande, cartes très arrondies)
//
// `colors`, `radius` et `typography` sont des objets MUTABLES : App.tsx appelle
// applyTheme() au démarrage, avant de charger les écrans, donc tous les
// StyleSheet.create() des écrans lisent déjà la bonne palette. Quand l'usager
// change de pays vers un thème différent, l'app redémarre (voir CountryContext).

const LEGACY = {
  ocean: '#0B4F4A',        // vert-bleu profond, couleur principale (marque)
  oceanDark: '#063431',
  lagoon: '#17B6A7',       // turquoise lagon, accent secondaire / succès
  coral: '#F0784B',        // corail-coucher de soleil, accent CTA
  ylang: '#F2B705',        // jaune ylang-ylang, alertes / notes
  gold: '#C9A227',         // or/laiton, accent premium
  onyx: '#14171C',         // noir profond, cartes "service premium"
  lavender: '#E8E3F5',
  lavenderSoft: '#F4F1FA',
  sage: '#E4EEDD',
  cream: '#F3E9D2',
  sand: '#FBF6EC',         // fond clair, sable
  sandDeep: '#F0E8D6',
  charcoal: '#1B2A2A',     // texte principal (basalte volcanique)
  slate: '#5B6B6A',        // texte secondaire
  line: '#E1D9C8',         // bordures
  white: '#FFFFFF',
  danger: '#D64545',
  success: '#1E9E6F',
};

const RAHA: typeof LEGACY = {
  ocean: '#6C3CE9',        // violet principal (marque, boutons, onglet actif)
  oceanDark: '#4A22B8',
  lagoon: '#9B7BFF',       // violet clair
  coral: '#FF6B8A',
  ylang: '#F5B700',
  gold: '#7C4DFF',         // accent violet vif (liens « Tout voir », pastilles)
  onyx: '#1E1537',         // violet-noir, cartes sombres
  lavender: '#EDE7FF',
  lavenderSoft: '#F7F4FF',
  sage: '#E4F6EE',
  cream: '#FFF3E0',
  sand: '#F4F0FF',         // fond des écrans
  sandDeep: '#E9E2FB',
  charcoal: '#1F1A33',
  slate: '#6B6585',
  line: '#E4DDF7',
  white: '#FFFFFF',
  danger: '#E5484D',
  success: '#1E9E6F',
};

const LEGACY_RADIUS = { sm: 8, md: 14, lg: 22, xl: 30, pill: 999 };
const MAYA_RADIUS = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 };

export const colors: typeof LEGACY = { ...LEGACY };
export const radius = { ...LEGACY_RADIUS };

export const spacing = (n: number) => n * 4;

// Ombre douce commune aux cartes du design Raha
export const softShadow = {
  shadowColor: '#5B3DD6',
  shadowOpacity: 0.10,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

function buildTypography() {
  return {
    display: { fontSize: 28, fontWeight: '800' as const, color: colors.charcoal, letterSpacing: -0.5 },
    h1: { fontSize: 22, fontWeight: '700' as const, color: colors.charcoal },
    h2: { fontSize: 18, fontWeight: '700' as const, color: colors.charcoal },
    body: { fontSize: 15, fontWeight: '400' as const, color: colors.charcoal },
    bodyMuted: { fontSize: 14, fontWeight: '400' as const, color: colors.slate },
    caption: { fontSize: 12, fontWeight: '500' as const, color: colors.slate },
    button: { fontSize: 15, fontWeight: '700' as const, color: colors.white },
  };
}
export const typography = buildTypography();

let mayaTheme = false;

// Le design Raha s'applique à tous les pays sauf les Comores.
export function themeIsMayaFor(countryId?: string | null): boolean {
  return !!countryId && countryId !== 'KM';
}

export function isMayaTheme(): boolean {
  return mayaTheme;
}

// À appeler UNE FOIS au démarrage, avant le chargement des écrans.
export function applyTheme(countryId?: string | null) {
  mayaTheme = themeIsMayaFor(countryId);
  Object.assign(colors, mayaTheme ? RAHA : LEGACY);
  Object.assign(radius, mayaTheme ? MAYA_RADIUS : LEGACY_RADIUS);
  Object.assign(typography, buildTypography());
}
