import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { colors } from '../theme/colors';
import { useCountry } from '../context/CountryContext';

// Catalogue des services affichés sur l'accueil et l'écran "Mes services".
//
// Le catalogue est DYNAMIQUE : le backend (GET /api/countries/:id ->
// services) décide quels services sont ouverts dans le pays choisi, et dans
// quel ordre. Les services génériques (course, taxi, location, livraison,
// transfert aéroport) sont ouverts partout ; Raha Mwana et les services
// spécialisés uniquement là où ils sont activés (aujourd'hui les Comores).
//
// Ce fichier ne garde que ce qui est propre à l'app : images, icônes, et
// les textes (traduits dans src/i18n/locales, clé services.<KEY>).
//
// `type` détermine l'action déclenchée au tap :
//  - 'BUS'     → recherche de trajet (TripSearch)
//  - 'VOITURE' → choix d'un prestataire véhicule (ChooseProvider / AvailableVehicles)
//  - 'CAMION'  → liste des agences de transport de marchandises (AgencyList)
//  - 'MAP'     → carte d'exploration du pays (MapExplore)
type ServiceType = 'BUS' | 'VOITURE' | 'CAMION' | 'MAP';

interface ServiceMeta {
  image: any;
  type: ServiceType;
  purpose?: string;
  icon?: string;
  bg?: string;
}

export const SERVICE_CATALOG: Record<string, ServiceMeta> = {
  DEPLACEMENTS: { image: require('../../assets/services/deplacements.jpg'), type: 'BUS' },
  TAXI: { image: require('../../assets/suggestions/raha-go.jpg'), type: 'VOITURE', purpose: 'Course en taxi' },
  ELEGANCE: { image: require('../../assets/services/elegance.jpg'), type: 'VOITURE', purpose: 'Voyage professionnel' },
  NOCES: { image: require('../../assets/services/noces.jpg'), type: 'VOITURE', purpose: 'Mariage / cérémonie' },
  COURSES: { image: require('../../assets/services/courses.jpg'), type: 'VOITURE', purpose: 'Course en ville' },
  LOCATION: { image: require('../../assets/services/location.jpg'), type: 'VOITURE', purpose: 'Location de véhicule' },
  VOYAGE: { image: require('../../assets/services/voyage.jpg'), type: 'BUS' },
  LIVRAISON: { image: require('../../assets/services/livraison.jpg'), type: 'CAMION', purpose: 'Livraison de colis' },
  TRANSFERT: { image: require('../../assets/services/transfert-aeroport.jpg'), type: 'VOITURE', purpose: 'Transfert aéroport' },
  VOYAGO: { image: require('../../assets/services/voyago.jpg'), type: 'BUS' },
  MWANA: { image: require('../../assets/services/mwana.jpg'), type: 'VOITURE', purpose: 'Accompagnement scolaire', icon: '🚸', bg: colors.ocean },
  EXCURSIONS: { image: require('../../assets/services/excursions.jpg'), type: 'MAP' },
};

// Ordre historique (configuration embarquée, quand le backend n'a pas répondu)
const DEFAULT_ORDER = ['DEPLACEMENTS', 'ELEGANCE', 'NOCES', 'COURSES', 'LOCATION', 'VOYAGE', 'LIVRAISON', 'TRANSFERT', 'VOYAGO', 'MWANA', 'EXCURSIONS'];

export interface AppService extends ServiceMeta {
  key: string;
  title: string;
  description: string;
  cta: string;
}

// Services ouverts dans le pays courant, traduits dans la langue courante.
export function useServices(): AppService[] {
  const { t, i18n } = useTranslation();
  const { country } = useCountry();
  return useMemo(() => {
    const keys = country.services
      ? country.services.map((s) => s.id)
      : DEFAULT_ORDER;
    return keys
      .filter((key) => SERVICE_CATALOG[key])
      .map((key) => {
        const backend = country.services?.find((s) => s.id === key);
        const meta = SERVICE_CATALOG[key];
        // Variante propre au pays dans la langue courante (ex : services.DEPLACEMENTS_KM)
        const ctxKey = `services.${key}_${country.id}`;
        const lang = i18n.resolvedLanguage || i18n.language;
        const pick = (field: string): string =>
          (i18n.getResource(lang, 'translation', `${ctxKey}.${field}`) as string | undefined)
          || t(`services.${key}.${field}`, { defaultValue: '' });
        return {
          ...meta,
          key,
          type: (backend?.uiType as ServiceType) || meta.type,
          purpose: backend?.purpose ?? meta.purpose,
          title: pick('title') || backend?.name || key,
          description: pick('description'),
          cta: pick('cta'),
        };
      });
  }, [country, t, i18n, i18n.language]);
}
