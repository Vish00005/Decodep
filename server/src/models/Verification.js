const mongoose = require('mongoose');

const verificationSchema = new mongoose.Schema({
  evidenceRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Evidence', required: true },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  result: { type: String, enum: ['PASS', 'FAIL'], required: true },
  expectedHash: { type: String, required: true },
  computedHash: { type: String, required: true },
  verificationType: { type: String, enum: ['STORED', 'EXTERNAL', 'HANDOVER'], default: 'STORED' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = {
  Verification: mongoose.model('Verification', verificationSchema),
};
