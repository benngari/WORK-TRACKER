const crudFactory = require('../utils/crudFactory');
const Expense = require('../models/Expense');
const { cloudinary } = require('../config/cloudinary');
const PaymentAllocation = require('../models/PaymentAllocation');

const base = crudFactory(Expense, { sort: { date: -1 }, lean: true });

module.exports = {
  ...base,
  // receipt photo: kept on the expense so you can prove what you bought
  addReceipt: async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'No photo uploaded' });
      const exp = await Expense.findOne({ _id: req.params.id, owner: req.user.id });
      if (!exp) return res.status(404).json({ message: 'Expense not found' });
      if (exp.receiptPublicId) {
        try { await cloudinary.uploader.destroy(exp.receiptPublicId); } catch (e) { /* clearing the old photo is best effort */ }
      }
      exp.receiptUrl = req.file.path;
      exp.receiptPublicId = req.file.filename;
      await exp.save();
      return res.json(exp);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to save the photo', error: err.message });
    }
  },
  removeReceipt: async (req, res) => {
    try {
      const exp = await Expense.findOne({ _id: req.params.id, owner: req.user.id });
      if (!exp) return res.status(404).json({ message: 'Expense not found' });
      if (exp.receiptPublicId) {
        try { await cloudinary.uploader.destroy(exp.receiptPublicId); } catch (e) { /* best effort */ }
      }
      exp.receiptUrl = '';
      exp.receiptPublicId = '';
      await exp.save();
      return res.json(exp);
    } catch (err) {
      return res.status(500).json({ message: 'Failed to remove the photo', error: err.message });
    }
  },
  // an expense that payments already cover cannot be deleted, or made smaller than what is covered
  remove: async (req, res) => {
    try {
      const used = await PaymentAllocation.findOne({ owner: req.user.id, expense: req.params.id }).select('_id').lean();
      if (used) return res.status(409).json({ message: 'Payments cover this expense. Remove that allocation on the Payments tab first.' });
    } catch (e) { /* fall through to the normal handler */ }
    return base.remove(req, res);
  },
  update: async (req, res) => {
    try {
      if (req.body && req.body.amount !== undefined) {
        const rows = await PaymentAllocation.find({ owner: req.user.id, expense: req.params.id }).select('amount').lean();
        const coveredTotal = rows.reduce((s, x) => s + Number(x.amount || 0), 0);
        if (Number(req.body.amount) < coveredTotal) {
          return res.status(409).json({ message: `KES ${coveredTotal} of this expense is already covered by payments, so it cannot be less than that.` });
        }
      }
    } catch (e) { /* fall through to the normal handler */ }
    return base.update(req, res);
  },
  // a retry from a phone that was offline must not create the same expense twice
  create: async (req, res) => {
    if (req.body.clientRequestId) {
      const already = await Expense.findOne({ owner: req.user.id, clientRequestId: req.body.clientRequestId }).lean();
      if (already) return res.status(200).json(already);
    }
    return base.create(req, res);
  },
};