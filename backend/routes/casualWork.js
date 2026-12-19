const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/casualController');
const auth = require('../middleware/auth');

router.use(auth);
router.post('/', ctrl.addWork);
router.put('/:id', ctrl.updateWork);
router.delete('/:id', ctrl.removeWork);

module.exports = router;