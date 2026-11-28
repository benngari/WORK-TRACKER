const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/checksController');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/', ctrl.list);
router.post('/dismiss', ctrl.dismiss);
router.post('/reset', ctrl.reset);

module.exports = router;