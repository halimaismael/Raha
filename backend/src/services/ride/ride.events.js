// Diffusion temps réel (Socket.io) des courses à la demande.
//
// Salles utilisées :
//   user:<id>          l'app du passager
//   independent:<id>   l'app d'un chauffeur indépendant
//   driver:<id>        l'app d'un chauffeur d'agence
//   ride:<id>          réservée au suivi détaillé d’une course (non utilisée pour les données sensibles)
//   share:<token>      la page publique de partage du trajet
//   ops:all / ops:<pays>  Raha Ops (alertes SOS, suivi des courses)
//
// Événements serveur -> client :
//   ride:offer            nouvelle course proposée au chauffeur (avec délai)
//   ride:offer_closed     l'offre n'est plus valable (expirée, annulée, prise)
//   ride:updated          nouvel état de la course
//   ride:driver_location  position du chauffeur pendant la course
//   sos:new / sos:updated alertes SOS (Raha Ops)

let io = null;

function setIo(instance) {
  io = instance;
}

function getIo() {
  return io;
}

function emit(room, event, payload) {
  try {
    if (io && room) io.to(room).emit(event, payload);
  } catch {
    // diffusion best-effort : ne doit jamais faire échouer l'action métier
  }
}

// Identité "chauffeur" à partir du jeton ou d'une ligne en base
function driverRoom({ independentDriverId, driverId }) {
  if (independentDriverId) return `independent:${independentDriverId}`;
  if (driverId) return `driver:${driverId}`;
  return null;
}

function driverIdentity(auth) {
  if (auth?.role === 'INDEPENDENT_DRIVER') return { independentDriverId: auth.id, driverId: null };
  if (auth?.role === 'AGENCY_DRIVER') return { independentDriverId: null, driverId: auth.id };
  return null;
}

// Vue passager -> salle du passager uniquement (elle contient le code de
// prise en charge, que le chauffeur ne doit pas voir). Le chauffeur reçoit
// sa propre vue (voir broadcast() dans ride.controller.js).
function emitRideUpdate(ride, passengerPayload) {
  emit(`user:${ride.userId}`, 'ride:updated', passengerPayload);
  emit(`share:${ride.shareToken}`, 'ride:updated', { id: ride.id, status: ride.status });
  emit(`ops:${ride.countryId}`, 'ride:updated', { id: ride.id, status: ride.status });
  emit('ops:all', 'ride:updated', { id: ride.id, status: ride.status, countryId: ride.countryId });
}

module.exports = { setIo, getIo, emit, driverRoom, driverIdentity, emitRideUpdate };
