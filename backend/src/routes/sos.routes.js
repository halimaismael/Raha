const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/sos.controller');
const { requireAuth } = require('../middleware/auth');

// Bouton SOS (passager / chauffeur) et suivi des alertes par Raha Ops
router.post('/', requireAuth(['USER', 'INDEPENDENT_DRIVER', 'AGENCY_DRIVER']), ctrl.raiseSos);
router.get('/', requireAuth(['SUPER_ADMIN']), ctrl.listSos);
router.patch('/:id', requireAuth(['SUPER_ADMIN']), ctrl.updateSos);

module.exports = router;
