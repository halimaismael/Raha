const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/country.controller');

// GET /api/services?country=XX (ou en-tête X-Country) — services ouverts dans le pays
router.get('/', ctrl.listServices);

module.exports = router;
