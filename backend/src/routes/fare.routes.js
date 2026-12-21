const express = require('express');
const router = express.Router();
const admin = require('../controllers/rideAdmin.controller');
const { requireAuth } = require('../middleware/auth');

// Raha Ops — tarifs et réglages des courses à la demande, par pays
router.delete('/rule/:id', requireAuth(['SUPER_ADMIN']), admin.deleteFare);
router.get('/:countryId', requireAuth(['SUPER_ADMIN']), admin.listFares);
router.put('/:countryId', requireAuth(['SUPER_ADMIN']), admin.upsertFare);
router.put('/:countryId/settings', requireAuth(['SUPER_ADMIN']), admin.updateSettings);

module.exports = router;
