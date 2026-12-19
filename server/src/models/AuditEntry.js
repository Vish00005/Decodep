const mongoose = require('mongoose');

const GENESIS_PREV_HASH = '0'.repeat(64);

const auditEntrySchema = new mongoose.Schema({
  index: { type: Number, required: true, unique: true },
  timestamp: { type: String, required: true },
  actorId: { type: String, required: true },
  actorRole: { type: String, required: true },
  action: { type: String, required: true },
  evidenceId: { type: String, default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  prevHash: { type: String, required: true },
  entryHash: { type: String, required: true },
});

module.exports = {
  AuditEntry: mongoose.model('AuditEntry', auditEntrySchema),
  GENESIS_PREV_HASH,
};
