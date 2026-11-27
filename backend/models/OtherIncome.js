const mongoose = require('mongoose');

// Money that is not from a job: a deal or commission, a bonus, a gift, a refund, or salary.
// It is kept completely apart from job payments, so it never changes job totals, ledgers, statements or reports.
const SOURCES = ['Salary', 'Deal / Commission', 'Bonus', 'Gift', 'Refund', 'Other'];

const otherIncomeSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, default: Date.now },
    amount: { type: Number, required: true, min: 0 },
    source: { type: String, enum: SOURCES, default: 'Other' },
    description: { type: String, trim: true },
    reference: { type: String, trim: true }, // M-PESA code, if any
    notes: { type: String, trim: true },
    clientRequestId: { type: String, trim: true }, // stops an offline retry saving the same income twice
  },
  { timestamps: true }
);

otherIncomeSchema.index({ owner: 1, date: -1 });
otherIncomeSchema.index({ owner: 1, clientRequestId: 1 }, { sparse: true });

const OtherIncome = mongoose.model('OtherIncome', otherIncomeSchema);
OtherIncome.SOURCES = SOURCES;
module.exports = OtherIncome;