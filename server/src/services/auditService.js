const { AuditEntry, GENESIS_PREV_HASH } = require('../models/AuditEntry');
const { computeSha256 } = require('./hashService');

// In-process mutex to serialize audit log appends so index and prevHash stay strictly consistent
let auditMutex = Promise.resolve();

function computeEntryHash({ index, timestamp, actorId, action, evidenceId, details, prevHash }) {
  const payload =
    String(index) +
    String(timestamp) +
    String(actorId) +
    String(action) +
    String(evidenceId || '') +
    JSON.stringify(details || {}) +
    String(prevHash);

  return computeSha256(payload);
}

/**
 * Append a tamper-evident audit entry in a serialized critical section.
 */
function appendAudit({ actorId, actorRole, action, evidenceId = null, details = {} }) {
  const task = auditMutex.then(async () => {
    const lastEntry = await AuditEntry.findOne().sort({ index: -1 }).lean();
    const index = lastEntry ? lastEntry.index + 1 : 0;
    const prevHash = lastEntry ? lastEntry.entryHash : GENESIS_PREV_HASH;
    const timestamp = new Date().toISOString();
    const normalizedActorId = String(actorId);
    const normalizedEvidenceId = evidenceId ? String(evidenceId) : null;

    const entryHash = computeEntryHash({
      index,
      timestamp,
      actorId: normalizedActorId,
      action,
      evidenceId: normalizedEvidenceId,
      details,
      prevHash,
    });

    const entry = await AuditEntry.create({
      index,
      timestamp,
      actorId: normalizedActorId,
      actorRole,
      action,
      evidenceId: normalizedEvidenceId,
      details,
      prevHash,
      entryHash,
    });

    return entry;
  });

  // Keep the mutex chain alive even if a single write rejects
  auditMutex = task.catch(() => {});
  return task;
}

/**
 * Recompute the entire hash chain from index 0 and report the first broken entry if any.
 */
async function verifyAuditChain() {
  const entries = await AuditEntry.find().sort({ index: 1 }).lean();
  const checkedAt = new Date().toISOString();

  if (entries.length === 0) {
    return {
      valid: true,
      totalEntries: 0,
      firstBrokenIndex: null,
      reason: 'Audit chain is empty (genesis state).',
      checkedAt,
    };
  }

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    if (entry.index !== i) {
      return {
        valid: false,
        totalEntries: entries.length,
        firstBrokenIndex: entry.index,
        reason: `Sequence gap or mismatch at position ${i}: found index ${entry.index}.`,
        checkedAt,
      };
    }

    const expectedPrevHash = i === 0 ? GENESIS_PREV_HASH : entries[i - 1].entryHash;
    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        totalEntries: entries.length,
        firstBrokenIndex: entry.index,
        reason: `Previous hash mismatch at index ${entry.index}.`,
        checkedAt,
      };
    }

    const recomputedHash = computeEntryHash({
      index: entry.index,
      timestamp: entry.timestamp,
      actorId: entry.actorId,
      action: entry.action,
      evidenceId: entry.evidenceId,
      details: entry.details,
      prevHash: entry.prevHash,
    });

    if (entry.entryHash !== recomputedHash) {
      return {
        valid: false,
        totalEntries: entries.length,
        firstBrokenIndex: entry.index,
        reason: `Entry hash mismatch at index ${entry.index} (entry data was modified).`,
        checkedAt,
      };
    }
  }

  return {
    valid: true,
    totalEntries: entries.length,
    firstBrokenIndex: null,
    reason: `All ${entries.length} audit entries verified intact.`,
    checkedAt,
  };
}

module.exports = {
  appendAudit,
  verifyAuditChain,
  computeEntryHash,
};
