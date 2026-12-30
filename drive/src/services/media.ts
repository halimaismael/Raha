import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Alert } from 'react-native';

// Prend une photo ou choisit une image, la redimensionne et la renvoie en data URI (base64).
export async function pickImage(source: 'camera' | 'library', maxWidth = 1280, compress = 0.6): Promise<string | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Raha Drive', source === 'camera' ? "Autorisez l'appareil photo dans les réglages." : 'Autorisez l\'accès aux photos dans les réglages.');
    return null;
  }
  const res = source === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const out = await ImageManipulator.manipulateAsync(
    a.uri,
    a.width > maxWidth ? [{ resize: { width: maxWidth } }] : [],
    { compress, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );
  return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
}

export function chooseImage(onPick: (dataUri: string) => void, maxWidth?: number, compress?: number) {
  Alert.alert('Ajouter une photo', undefined, [
    { text: "Prendre une photo", onPress: async () => { const d = await pickImage('camera', maxWidth, compress); if (d) onPick(d); } },
    { text: 'Choisir dans la galerie', onPress: async () => { const d = await pickImage('library', maxWidth, compress); if (d) onPick(d); } },
    { text: 'Annuler', style: 'cancel' },
  ]);
}
