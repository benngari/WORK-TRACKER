const mongoose = require('mongoose');

// Links a Payment to a Job, with the amount of that payment allocated to that job.
// One payment can be split across multiple jobs; one job can receive multiple allocations.
const allocationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    amount: { type: Number, required: true },
    // Whether this money counts toward the job's callout payment, or is a
    // separate fare/transport reimbursement (never mixed into the KES/callout
    // payment calculation, per the "don't mix fare with earnings" rule).
    allocationType: { type: String, enum: ['Payment', 'Fare', 'Expense'], default: 'Payment' },
    // set only when this money covers one of the job's expenses (it never counts as job payment or fare)
    expense: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null, index: true },
    notes: { type: String, trim: true },
    clientRequestId: { type: String, trim: true }, // stops an offline retry counting the same allocation twice
  },
  { timestamps: true }
);

allocationSchema.index({ owner: 1, job: 1 });
allocationSchema.index({ owner: 1, clientRequestId: 1 }, { sparse: true });

module.exports = mongoose.model('PaymentAllocation', allocationSchema);