const mongoose = require('mongoose');

// A casual worker the owner pays (the reverse of a client who pays the owner).
const casualSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    dailyRate: { type: Number, default: 0, min: 0 }, // usual pay per day, fills in when work is added
    notes: { type: String, trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

casualSchema.index({ owner: 1, name: 1 });
module.exports = mongoose.model('Casual', casualSchema);