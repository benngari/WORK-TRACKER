const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    defaultRate: { type: Number, default: 1500 }, // KES per callout/day
    currency: { type: String, default: 'KES' },
    businessName: { type: String, trim: true }, // shown on quotes and invoices
    businessPhone: { type: String, trim: true },
    businessEmail: { type: String, trim: true },
    paymentInfo: { type: String, trim: true }, // how clients should pay, e.g. a till number
    dismissedChecks: [{ type: String }], // mistake-checker items you marked as fine
    monthlySummaryEmail: { type: Boolean, default: false }, // email last month's summary on the 1st
    lastSummarySent: { type: String, trim: true }, // the month key of the last summary sent, so it is never sent twice
    monthlyTarget: { type: Number, default: 0, min: 0 }, // income goal for each month (0 = none)
    overdueDays: { type: Number, default: 30, min: 1 }, // unpaid this long after the last visit = overdue
    fareTrips: [{ _id: false, label: { type: String, trim: true }, amount: { type: Number, default: 0 } }], // usual trips for one-tap fares
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
