const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/backupController');
const auth = require('../middleware/auth');

router.use(auth);
const restoreCtrl = require('../controllers/restoreController');
router.get('/export', ctrl.exportAll);
router.get('/excel-data', restoreCtrl.excelData);
router.post('/restore', restoreCtrl.restore);

module.exports = router;