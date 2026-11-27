const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/expenseController');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
const { upload } = require('../config/cloudinary');
router.post('/:id/receipt', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      console.error('Receipt upload error:', err);
      return res.status(400).json({ message: err.message || 'Photo upload failed' });
    }
    next();
  });
}, ctrl.addReceipt);
router.delete('/:id/receipt', ctrl.removeReceipt);
router.delete('/:id', ctrl.remove);

module.exports = router;