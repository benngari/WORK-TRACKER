const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/askController');
const auth = require('../middleware/auth');

router.use(auth);
router.post('/', ctrl.ask);

module.exports = router;