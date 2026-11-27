const crudFactory = require('../utils/crudFactory');
const Expense = require('../models/Expense');
const PaymentAllocation = require('../models/PaymentAllocation');

const base = crudFactory(Expense, { sort: { date: -1 }, lean: true });

module.exports = {
  ...base,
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