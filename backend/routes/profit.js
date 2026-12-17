const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/profitController');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/', ctrl.monthly);
router.get('/ranking', ctrl.ranking);
router.get('/today', ctrl.today);
router.get('/year', ctrl.year);
router.get('/pace', require('../controllers/paceController').pace);
router.get('/route', require('../controllers/paceController').route);

module.exports = router;