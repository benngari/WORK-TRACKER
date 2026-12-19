const mongoose = require('mongoose');

// Money the owner paid to a casual (cash, M-PESA...). Paid minus earned is what is still owed.
const casualPaySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    casual: { type: mongoose.Schema.Types.ObjectId, ref: 'Casual', required: true, index: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['Cash', 'M-PESA', 'Bank Transfer', 'Other'], default: 'Cash' },
    reference: { type: String, trim: true }, // M-PESA code, if any
    site: { type: mongoose.Schema.Types.ObjectId, ref: 'Site', default: null }, // optional: paid for work at this site
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

casualPaySchema.index({ owner: 1, date: -1 });
module.exports = mongoose.model('CasualPay', casualPaySchema);