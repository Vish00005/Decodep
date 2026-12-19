const mongoose = require('mongoose');

const EVIDENCE_STATUSES = ['Verified', 'Pending Transfer', 'TAMPERED'];

const evidenceSchema = new mongoose.Schema({
  caseRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', required: true },
  originalName: { type: String, required: true },
  storedName: { type: String, required: true, unique: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  sha256: { type: String, required: true },
  description: { type: String, required: true, trim: true },
  collectedBy: { type: String, required: true, trim: true },
  collectedAt: { type: Date, required: true },
  currentHolder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: EVIDENCE_STATUSES, default: 'Verified' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = {
  Evidence: mongoose.model('Evidence', evidenceSchema),
  EVIDENCE_STATUSES,
};
