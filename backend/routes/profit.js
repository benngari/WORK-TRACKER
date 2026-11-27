const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/profitController');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/', ctrl.monthly);

module.exports = router;