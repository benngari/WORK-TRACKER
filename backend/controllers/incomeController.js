const crudFactory = require('../utils/crudFactory');
const OtherIncome = require('../models/OtherIncome');

const base = crudFactory(OtherIncome, { sort: { date: -1 }, lean: true });

module.exports = {
  ...base,
  // a retry from a phone that was offline must not save the same income twice
  create: async (req, res) => {
    if (req.body && req.body.clientRequestId) {
      const already = await OtherIncome.findOne({ owner: req.user.id, clientRequestId: req.body.clientRequestId }).lean();
      if (already) return res.status(200).json(already);
    }
    return base.create(req, res);
  },
};