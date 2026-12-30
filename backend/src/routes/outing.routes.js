const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/outing.controller');
const { requireAuth } = require('../middleware/auth');

// Raha Vélos / Raha Moto : zones, location, sorties solo ou en groupe, chat
router.use(requireAuth(['USER']));
router.get('/zones', ctrl.zones);
router.get('/vehicles', ctrl.vehicles);
router.get('/open', ctrl.open);
router.get('/mine', ctrl.mine);
router.post('/', ctrl.create);
router.get('/:id', ctrl.getOne);
router.post('/:id/join', ctrl.join);
router.post('/:id/start', ctrl.start);
router.post('/:id/location', ctrl.location);
router.post('/:id/finish', ctrl.finish);
router.post('/:id/cancel', ctrl.cancel);
router.get('/:id/messages', ctrl.messages);
router.post('/:id/messages', ctrl.postMessage);

module.exports = router;
