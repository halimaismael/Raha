require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Server } = require('socket.io');

const prisma = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');
const { registerTrackingSocket } = require('./sockets/tracking.socket');
const { registerRideSocket } = require('./sockets/ride.socket');
const rideEvents = require('./services/ride/ride.events');
const { startSweeper } = require('./services/ride/dispatch.service');
const { countryContext } = require('./middleware/country');

const authRoutes = require('./routes/auth.routes');
const agencyRoutes = require('./routes/agency.routes');
const vehicleRoutes = require('./routes/vehicle.routes');
const tripRoutes = require('./routes/trip.routes');
const bookingRoutes = require('./routes/booking.routes');
const paymentRoutes = require('./routes/payment.routes');
const trackingRoutes = require('./routes/tracking.routes');
const driverRoutes = require('./routes/driver.routes');
const independentDriverRoutes = require('./routes/independentDriver.routes');
const notificationRoutes = require('./routes/notification.routes');
const mwanaRoutes = require('./routes/mwana.routes');
const superAdminRoutes = require('./routes/superAdmin.routes');
const countryRoutes = require('./routes/country.routes');
const serviceRoutes = require('./routes/service.routes');
const userRoutes = require('./routes/user.routes');
// Courses à la demande (type Uber/Bolt)
const rideRoutes = require('./routes/ride.routes');
const activityRoutes = require('./routes/activity.routes');
const outingRoutes = require('./routes/outing.routes');
const driveRoutes = require('./routes/drive.routes');
const fareRoutes = require('./routes/fare.routes');
const promoRoutes = require('./routes/promo.routes');
const sosRoutes = require('./routes/sos.routes');
const shareRoutes = require('./routes/share.routes');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }, // à restreindre en production
});

app.set('io', io);

app.use(helmet());
app.use(cors());
// Limite relevée (par défaut 100kb) car les photos de véhicule/profil sont
// envoyées en base64 directement dans le JSON (voir photoUrl côté mobile).
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'raha-api' }));

// Page publique de partage d'un trajet (lien envoyé par le passager)
app.use('/share', shareRoutes);

// Pays en contexte sur toutes les routes de l'API (req.country / req.countryId)
app.use('/api', countryContext());

app.use('/api/countries', countryRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/users', userRoutes);

app.use('/api/auth', authRoutes);
app.use('/api/agencies', agencyRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/independent-drivers', independentDriverRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/mwana-requests', mwanaRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/outings', outingRoutes);
app.use('/api/drive', driveRoutes);
app.use('/api/fares', fareRoutes);
app.use('/api/promos', promoRoutes);
app.use('/api/sos', sosRoutes);

app.use(errorHandler);

registerTrackingSocket(io, prisma);
registerRideSocket(io);
rideEvents.setIo(io);
// Attribution automatique des courses : délais de réponse et relances
startSweeper();
// Chauffeurs d'exemple (~20 par pays) et simulation de leurs courses
require('./services/ride/demoDrivers.service').startDemoSimulator();
setTimeout(() => require('./services/outing/demo.service').ensureOutingDemo().catch((e) => console.error('[outings-demo]', e.message)), 15000);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚐 Raha API en écoute sur le port ${PORT}`);
});
