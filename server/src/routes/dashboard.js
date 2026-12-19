const express = require('express');
const { authenticate } = require('../middleware/auth');
const { Case } = require('../models/Case');
const { Evidence } = require('../models/Evidence');
const { Transfer } = require('../models/Transfer');
const { Verification } = require('../models/Verification');
const { AuditEntry } = require('../models/AuditEntry');
const { User } = require('../models/User');

const router = express.Router();

router.get('/stats', authenticate, async (req, res, next) => {
  try {
    const [totalCases, totalEvidence, pendingTransfers, failedVerifications, tamperedCount, recentAudit, evidenceList] =
      await Promise.all([
        Case.countDocuments(),
        Evidence.countDocuments(),
        Transfer.countDocuments({ status: 'PENDING' }),
        Verification.countDocuments({ result: 'FAIL' }),
        Evidence.countDocuments({ status: 'TAMPERED' }),
        AuditEntry.find().sort({ index: -1 }).limit(12).lean(),
        Evidence.find()
          .populate('caseRef', 'caseId title')
          .populate('currentHolder', 'name email role')
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

    const actorIds = [...new Set(recentAudit.map((a) => a.actorId))];
    const actors = await User.find({ _id: { $in: actorIds } }).select('name role').lean();
    const actorMap = Object.fromEntries(actors.map((u) => [String(u._id), u]));

    const enrichedAudit = recentAudit.map((entry) => ({
      ...entry,
      actorName: actorMap[entry.actorId]?.name || 'System',
    }));

    res.json({
      counts: {
        totalCases,
        totalEvidence,
        pendingTransfers,
        failedVerifications,
        tamperedCount,
      },
      recentActivity: enrichedAudit,
      evidenceList,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
