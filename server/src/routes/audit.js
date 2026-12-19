const express = require('express');
const { AuditEntry } = require('../models/AuditEntry');
const { User } = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');
const { verifyAuditChain } = require('../services/auditService');
const { NODE_ENV } = require('../config/env');

const router = express.Router();

// Append-only audit log: NO PUT/PATCH/DELETE routes exist.

router.get('/', authenticate, async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);
    const entries = await AuditEntry.find().sort({ index: -1 }).limit(limit).lean();

    const actorIds = [...new Set(entries.map((e) => e.actorId))];
    const actors = await User.find({ _id: { $in: actorIds } }).select('name email role').lean();
    const actorMap = Object.fromEntries(actors.map((u) => [String(u._id), u]));

    const enriched = entries.map((e) => ({
      ...e,
      actorName: actorMap[e.actorId]?.name || 'System',
    }));

    const chainStatus = await verifyAuditChain();

    res.json({ entries: enriched, chainStatus });
  } catch (err) {
    next(err);
  }
});

router.get('/verify', authenticate, async (req, res, next) => {
  try {
    const chainStatus = await verifyAuditChain();
    res.json({ chainStatus });
  } catch (err) {
    next(err);
  }
});

router.get('/export', authenticate, async (req, res, next) => {
  try {
    const entries = await AuditEntry.find().sort({ index: 1 }).lean();
    const chainStatus = await verifyAuditChain();

    const payload = {
      exportedAt: new Date().toISOString(),
      notice: 'DEMO - Synthetic evidence only.',
      chainStatus,
      entries,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="evidencechain-audit-log.json"');
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    next(err);
  }
});

/**
 * Hidden/dev-only endpoint for hackathon demo: directly mutates an audit entry in MongoDB
 * without recomputing its hash, simulating database-level tampering.
 */
router.post('/dev/simulate-tamper', authenticate, authorize('Admin'), async (req, res, next) => {
  try {
    if (NODE_ENV === 'production' && req.body.confirmDevDemo !== true) {
      return res.status(403).json({ error: 'Simulate tampering is disabled in production.' });
    }

    const total = await AuditEntry.countDocuments();
    if (total === 0) {
      return res.status(400).json({ error: 'No audit entries exist to tamper with.' });
    }

    const targetIndex =
      typeof req.body.index === 'number' ? req.body.index : Math.max(0, Math.floor(total / 2));

    const entry = await AuditEntry.findOne({ index: targetIndex }).lean();
    if (!entry) {
      return res.status(404).json({ error: `Audit entry at index ${targetIndex} not found.` });
    }

    await AuditEntry.collection.updateOne(
      { _id: entry._id },
      {
        $set: {
          details: {
            ...(entry.details || {}),
            tamperedDemoNote: 'ALTERED_DIRECTLY_IN_DB',
          },
        },
      }
    );

    res.json({
      message: `Simulated DB tampering on audit entry #${targetIndex}. Run "Verify Audit Chain" to detect it.`,
      tamperedIndex: targetIndex,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
