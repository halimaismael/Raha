const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/activity.controller');
const { requireAuth } = require('../middleware/auth');

// Activité de l'usager (onglet « Activité »)
router.get('/mine', requireAuth(['USER']), ctrl.listMine);
router.post('/demo', requireAuth(['USER']), ctrl.createDemo);
router.get('/:id', requireAuth(['USER']), ctrl.getOne);

module.exports = router;
