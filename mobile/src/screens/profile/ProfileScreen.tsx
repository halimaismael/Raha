import React from 'react';
import { isMayaTheme } from '../../theme/colors';
import ProfileScreenMaya from './ProfileScreenMaya';
import ProfileScreenClassic from './ProfileScreenClassic';

// Design Raha (violet) pour tous les pays sauf les Comores, qui gardent le design d'origine.
export default function ProfileScreen(props: any) {
  return isMayaTheme() ? <ProfileScreenMaya {...props} /> : <ProfileScreenClassic {...props} />;
}
