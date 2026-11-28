const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/summaryController');
const auth = require('../middleware/auth');

// the cron call is protected by a secret header instead of a login
router.post('/cron', ctrl.cron);
router.get('/preview', auth, ctrl.preview);
router.post('/email-me', auth, ctrl.emailMe);

module.exports = router;