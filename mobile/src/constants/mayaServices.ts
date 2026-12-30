// Services du design Raha/Raha (tous les pays sauf les Comores).
// `route` = écran ouvert au tap. Les services dont la fonctionnalité n'est pas
// encore branchée (`soon: true`) ouvrent un écran « Bientôt disponible ».
export interface MayaService {
  key: string;
  image: any;
  route: string;
  params?: Record<string, any>;
  soon?: boolean;
}

export const MAYA_SERVICES: Record<string, MayaService> = {
  COURSE: { key: 'COURSE', image: require('../../assets/maya/course.png'), route: 'RideRequest' },
  RESERVER: { key: 'RESERVER', image: require('../../assets/maya/reserver.png'), route: 'TripSearch', params: {} },
  TRAINS: { key: 'TRAINS', image: require('../../assets/maya/trains.png'), route: 'ServiceSoon', soon: true },
  ELLES: { key: 'ELLES', image: require('../../assets/maya/elles.png'), route: 'ServiceSoon', soon: true },
  JEUNES: { key: 'JEUNES', image: require('../../assets/maya/jeunes.png'), route: 'ServiceSoon', soon: true },
  LOCALISATION: { key: 'LOCALISATION', image: require('../../assets/maya/localisation.png'), route: 'MapExplore' },
  LOCATION: { key: 'LOCATION', image: require('../../assets/maya/location.png'), route: 'RentalIntro' },
  REPAS: { key: 'REPAS', image: require('../../assets/maya/repas.png'), route: 'ServiceSoon', soon: true },
  SHOPPING: { key: 'SHOPPING', image: require('../../assets/maya/shopping.png'), route: 'CoursesIntro', params: { purpose: 'Course en ville' } },
  MOTO: { key: 'MOTO', image: require('../../assets/maya/moto.png'), route: 'ServiceSoon', soon: true },
  VELOS: { key: 'VELOS', image: require('../../assets/maya/velos.png'), route: 'ServiceSoon', soon: true },
  DIVERS: { key: 'DIVERS', image: require('../../assets/maya/divers.png'), route: 'OtherServices' },
};

// Les 9 services de l'accueil
export const MAYA_HOME_KEYS = ['COURSE', 'RESERVER', 'VELOS', 'TRAINS', 'ELLES', 'JEUNES', 'MOTO', 'LOCATION', 'LOCALISATION'];
// Onglet Services : tout, sauf ceux de la section « Faites-vous livrer »
export const MAYA_GRID_KEYS = ['COURSE', 'RESERVER', 'TRAINS', 'ELLES', 'JEUNES', 'LOCALISATION', 'LOCATION', 'MOTO', 'VELOS', 'DIVERS'];
export const MAYA_DELIVERY_KEYS = ['REPAS', 'SHOPPING'];
