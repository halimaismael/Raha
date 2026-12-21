const prisma = require('../config/db');
const { verifyToken } = require('../utils/jwt');
const presence = require('../services/ride/presence.service');

// ------------------------------------------------------------
// Socket.io des courses à la demande (type Uber/Bolt).
//
// Connexion authentifiée : io(URL, { auth: { token } }). Selon le rôle du
// jeton, la socket rejoint automatiquement sa salle personnelle
// (user:<id>, independent:<id>, driver:<id>) et, pour Raha Ops, ops:<pays>
// ou ops:all.
//
// Client -> serveur :
//   ride:join      { rideId }  suivre une course (passager ou chauffeur de la course)
//   ride:leave     { rideId }
//   share:join     { token }   page publique de partage (sans compte)
//   driver:ping    { lat, lng, heading?, speedKmh? }  position du chauffeur (~5 s)
//
// Les événements serveur -> client sont décrits dans services/ride/ride.events.js.
// Les événements historiques (join:trip, driver:location...) restent gérés
// par tracking.socket.js.
// ------------------------------------------------------------

function authFromSocket(socket) {
  const token = socket.handshake?.auth?.token
    || (socket.handshake?.headers?.authorization || '').replace(/^Bearer /, '');
  if (!token) return null;
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}

function personalRoom(auth) {
  if (!auth) return null;
  if (auth.role === 'USER') return `user:${auth.id}`;
  if (auth.role === 'INDEPENDENT_DRIVER') return `independent:${auth.id}`;
  if (auth.role === 'AGENCY_DRIVER') return `driver:${auth.id}`;
  return null;
}

function registerRideSocket(io) {
  io.on('connection', (socket) => {
    const auth = authFromSocket(socket);
    socket.data.auth = auth;
    const room = personalRoom(auth);
    if (room) socket.join(room);
    if (auth?.role === 'SUPER_ADMIN') {
      socket.join(auth.scope === 'COUNTRY' && auth.countryId ? `ops:${auth.countryId}` : 'ops:all');
    }

    socket.on('ride:join', async ({ rideId } = {}) => {
      if (!auth || !rideId) return;
      try {
        const ride = await prisma.ride.findUnique({
          where: { id: String(rideId) },
          select: { userId: true, independentDriverId: true, driverId: true },
        });
        const allowed = ride && (
          (auth.role === 'USER' && ride.userId === auth.id)
          || (auth.role === 'INDEPENDENT_DRIVER' && ride.independentDriverId === auth.id)
          || (auth.role === 'AGENCY_DRIVER' && ride.driverId === auth.id)
          || auth.role === 'SUPER_ADMIN'
        );
        if (allowed) socket.join(`ride:${rideId}`);
      } catch { /* ignoré */ }
    });

    socket.on('ride:leave', ({ rideId } = {}) => {
      if (rideId) socket.leave(`ride:${rideId}`);
    });

    socket.on('share:join', ({ token } = {}) => {
      if (typeof token === 'string' && /^[a-f0-9]{32}$/.test(token)) socket.join(`share:${token}`);
    });

    socket.on('driver:ping', async (data = {}) => {
      if (!auth || !['INDEPENDENT_DRIVER', 'AGENCY_DRIVER'].includes(auth.role)) return;
      try {
        await presence.updateLocation(auth, data);
      } catch { /* position invalide : ignorée */ }
    });
  });
}

module.exports = { registerRideSocket };
