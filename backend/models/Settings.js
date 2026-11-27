const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    defaultRate: { type: Number, default: 1500 }, // KES per callout/day
    currency: { type: String, default: 'KES' },
    monthlyTarget: { type: Number, default: 0, min: 0 }, // income goal for each month (0 = none)
    overdueDays: { type: Number, default: 30, min: 1 }, // unpaid this long after the last visit = overdue
    fareTrips: [{ _id: false, label: { type: String, trim: true }, amount: { type: Number, default: 0 } }], // usual trips for one-tap fares
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
