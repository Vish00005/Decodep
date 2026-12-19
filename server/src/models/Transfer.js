const mongoose = require('mongoose');

const TRANSFER_STATUSES = ['PENDING', 'ACKNOWLEDGED', 'REJECTED', 'CANCELLED'];

const transferSchema = new mongoose.Schema({
  evidenceRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, trim: true },
  status: { type: String, enum: TRANSFER_STATUSES, default: 'PENDING' },
  integrityAtHandover: {
    passed: { type: Boolean, default: null },
    computedHash: { type: String, default: null },
  },
  createdAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null },
});

module.exports = {
  Transfer: mongoose.model('Transfer', transferSchema),
  TRANSFER_STATUSES,
};
