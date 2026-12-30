const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ride.controller');
const admin = require('../controllers/rideAdmin.controller');
const { requireAuth } = require('../middleware/auth');
const { verifyToken } = require('../utils/jwt');

// Courses à la demande (type Uber/Bolt). Les réservations via agences
// restent sur /api/bookings.

const DRIVER_ROLES = ['INDEPENDENT_DRIVER', 'AGENCY_DRIVER'];
const RIDE_PARTIES = ['USER', ...DRIVER_ROLES];

// Jeton facultatif : l'estimation marche sans compte, mais un usager
// connecté voit si son code promo lui est encore applicable.
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try { req.auth = verifyToken(header.split(' ')[1]); } catch { /* ignoré */ }
  }
  next();
}

// Public
router.get('/options', ctrl.getOptions);
router.post('/estimate', optionalAuth, ctrl.estimate);
router.post('/proposals', optionalAuth, ctrl.proposals);
router.get('/shared/:token', ctrl.getSharedRide);

// Raha Ops (déclarées avant "/:id")
router.get('/admin/list', requireAuth(['SUPER_ADMIN']), admin.listRides);
router.get('/admin/stats', requireAuth(['SUPER_ADMIN']), admin.rideStats);
router.get('/admin/drivers-online', requireAuth(['SUPER_ADMIN']), admin.onlineDrivers);

// Chauffeur
router.get('/driver/state', requireAuth(DRIVER_ROLES), ctrl.getDriverState);
router.post('/driver/online', requireAuth(DRIVER_ROLES), ctrl.driverOnline);
router.post('/driver/offline', requireAuth(DRIVER_ROLES), ctrl.driverOffline);
router.post('/driver/location', requireAuth(DRIVER_ROLES), ctrl.driverLocation);
router.get('/driver/history', requireAuth(DRIVER_ROLES), ctrl.listDriverRides);
router.get('/driver/earnings', requireAuth(DRIVER_ROLES), ctrl.driverEarnings);
router.post('/offers/:offerId/accept', requireAuth(DRIVER_ROLES), ctrl.acceptOffer);
router.post('/offers/:offerId/decline', requireAuth(DRIVER_ROLES), ctrl.declineOffer);

// Passager
router.post('/', requireAuth(['USER']), ctrl.requestRide);
router.get('/mine', requireAuth(['USER']), ctrl.listMyRides);
router.get('/active', requireAuth(RIDE_PARTIES), ctrl.getActiveRide);
router.post('/:id/cancel', requireAuth(['USER']), ctrl.cancelRide);

// Chauffeur attribué
router.post('/:id/arrived', requireAuth(DRIVER_ROLES), ctrl.driverArrived);
router.post('/:id/start', requireAuth(DRIVER_ROLES), ctrl.startRide);
router.post('/:id/complete', requireAuth(DRIVER_ROLES), ctrl.completeRide);
router.post('/:id/driver-cancel', requireAuth(DRIVER_ROLES), ctrl.driverCancel);

// Passager ou chauffeur de la course
router.post('/:id/rate', requireAuth(RIDE_PARTIES), ctrl.rateRide);
router.get('/:id/receipt', requireAuth(RIDE_PARTIES), ctrl.getReceipt);
router.get('/:id/locations', requireAuth(RIDE_PARTIES), ctrl.getRideLocations);
router.get('/:id', requireAuth(RIDE_PARTIES), ctrl.getRide);

module.exports = router;
