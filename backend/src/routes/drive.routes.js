const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/drive.controller');
const { requireAuth } = require('../middleware/auth');

// Raha Drive : candidature et compte chauffeur
router.post('/register', ctrl.register);
router.post('/login', ctrl.login);

const driver = requireAuth(['INDEPENDENT_DRIVER']);
router.get('/me', driver, ctrl.me);
router.get('/application', driver, ctrl.getApplication);
router.put('/application', driver, ctrl.saveApplication);
router.put('/application/documents/:kind', driver, ctrl.uploadDocument);
router.post('/application/submit', driver, ctrl.submit);

// Équipe Raha
const admin = requireAuth(['SUPER_ADMIN']);
router.get('/admin/stats', admin, ctrl.adminStats);
router.get('/admin/applications', admin, ctrl.adminList);
router.get('/admin/drivers', admin, ctrl.adminDrivers);
router.get('/admin/analytics', admin, ctrl.adminAnalytics);
router.get('/admin/documents/:id', admin, ctrl.adminDocument);
router.patch('/admin/documents/:id', admin, ctrl.adminReviewDocument);
router.post('/admin/applications/:id/approve', admin, ctrl.adminApprove);
router.post('/admin/applications/:id/reject', admin, ctrl.adminReject);

module.exports = router;
