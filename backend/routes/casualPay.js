const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/casualController');
const auth = require('../middleware/auth');

router.use(auth);
router.post('/', ctrl.addPay);
router.put('/:id', ctrl.updatePay);
router.delete('/:id', ctrl.removePay);

module.exports = router;