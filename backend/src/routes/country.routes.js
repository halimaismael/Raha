const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/country.controller');
const { requireAuth, requireGlobalAdmin } = require('../middleware/auth');

// Super-admin (déclarées avant "/:id")
router.get('/admin/all', requireAuth(['SUPER_ADMIN']), ctrl.adminListCountries);
router.get('/admin/admins', requireAuth(['SUPER_ADMIN']), requireGlobalAdmin(), ctrl.listAdmins);
router.post('/admin/admins', requireAuth(['SUPER_ADMIN']), requireGlobalAdmin(), ctrl.createCountryAdmin);
router.delete('/admin/admins/:id', requireAuth(['SUPER_ADMIN']), requireGlobalAdmin(), ctrl.deleteCountryAdmin);
router.patch('/cities/:cityId', requireAuth(['SUPER_ADMIN']), ctrl.updateCity);
router.patch('/:id', requireAuth(['SUPER_ADMIN']), ctrl.updateCountry);
router.put('/:id/services/:serviceId', requireAuth(['SUPER_ADMIN']), ctrl.setCountryService);
router.post('/:id/cities', requireAuth(['SUPER_ADMIN']), ctrl.createCity);

// Public
router.get('/', ctrl.listCountries);
router.get('/:id', ctrl.getCountry);

module.exports = router;
