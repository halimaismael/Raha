import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from './api';

// Socket authentifiée des courses à la demande : le serveur place
// automatiquement la connexion dans la salle du compte (passager ou
// chauffeur) grâce au jeton. Distincte de services/socket.ts (suivi des
// trajets programmés), qui reste inchangée.

let socket: Socket | null = null;
let socketToken: string | null = null;

export async function getRideSocket(): Promise<Socket> {
  const token = await AsyncStorage.getItem('@comoro_move_token');
  if (socket && socketToken === token) {
    if (!socket.connected) socket.connect();
    return socket;
  }
  if (socket) socket.disconnect();
  socketToken = token;
  socket = io(API_URL.replace(/\/api\/?$/, ''), { transports: ['websocket'], auth: { token } });
  return socket;
}

export function closeRideSocket() {
  if (socket) socket.disconnect();
  socket = null;
  socketToken = null;
}
