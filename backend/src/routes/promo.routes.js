const express = require('express');
const router = express.Router();
const admin = require('../controllers/rideAdmin.controller');
const { requireAuth } = require('../middleware/auth');

// Raha Ops — codes promo des courses à la demande
router.get('/', requireAuth(['SUPER_ADMIN']), admin.listPromos);
router.post('/', requireAuth(['SUPER_ADMIN']), admin.createPromo);
router.patch('/:id', requireAuth(['SUPER_ADMIN']), admin.updatePromo);

module.exports = router;
