import { Platform } from 'react-native';
import { PROVIDER_GOOGLE } from 'react-native-maps';

// Android : Google Maps. iPhone : Apple Plans, intégré à iOS et sans clé API.
export const MAP_PROVIDER = Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined;
