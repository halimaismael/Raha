import React from 'react';
import { isMayaTheme } from '../../theme/colors';
import MesServicesScreenMaya from './MesServicesScreenMaya';
import MesServicesScreenClassic from './MesServicesScreenClassic';

// Design Raha (violet) pour tous les pays sauf les Comores, qui gardent le design d'origine.
export default function MesServicesScreen(props: any) {
  return isMayaTheme() ? <MesServicesScreenMaya {...props} /> : <MesServicesScreenClassic {...props} />;
}
