const mongoose = require('mongoose');

// One day (or part of a day) of work a casual did, usually at one of the owner's sites. This is what the owner owes.
const casualWorkSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    casual: { type: mongoose.Schema.Types.ObjectId, ref: 'Casual', required: true, index: true },
    site: { type: mongoose.Schema.Types.ObjectId, ref: 'Site', default: null },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', default: null }, // optional: the callout this work was for
    date: { type: Date, required: true },
    days: { type: Number, default: 1, min: 0 },
    rate: { type: Number, default: 0, min: 0 },
    amount: { type: Number, required: true, min: 0 }, // days x rate, or a fixed amount typed by the owner
    description: { type: String, trim: true },
  },
  { timestamps: true }
);

casualWorkSchema.index({ owner: 1, date: -1 });
module.exports = mongoose.model('CasualWork', casualWorkSchema);