const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/user.controller');
const { requireAuth } = require('../middleware/auth');

router.get('/me', requireAuth(['USER']), ctrl.getMe);
router.patch('/me', requireAuth(['USER']), ctrl.updateMe);

module.exports = router;
