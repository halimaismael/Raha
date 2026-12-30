import React from 'react';
import { isMayaTheme } from '../../theme/colors';
import HomeScreenMaya from './HomeScreenMaya';
import HomeScreenClassic from './HomeScreenClassic';

// Design Raha (violet) pour tous les pays sauf les Comores, qui gardent le design d'origine.
export default function HomeScreen(props: any) {
  return isMayaTheme() ? <HomeScreenMaya {...props} /> : <HomeScreenClassic {...props} />;
}
