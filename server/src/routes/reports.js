const express = require('express');
const { Evidence } = require('../models/Evidence');
const { Case } = require('../models/Case');
const { Transfer } = require('../models/Transfer');
const { Verification } = require('../models/Verification');
const { authenticate } = require('../middleware/auth');
const { verifyAuditChain, appendAudit } = require('../services/auditService');
const { streamEvidencePdfReport } = require('../services/pdfService');

const router = express.Router();

router.get('/evidence/:id/pdf', authenticate, async (req, res, next) => {
  try {
    const evidence = await Evidence.findById(req.params.id)
      .populate('caseRef', 'caseId title description')
      .populate('currentHolder', 'name email role')
      .lean();

    if (!evidence) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    const [caseDoc, transfers, verifications, auditStatus] = await Promise.all([
      Case.findById(evidence.caseRef?._id || evidence.caseRef).lean(),
      Transfer.find({ evidenceRef: evidence._id })
        .populate('from', 'name email role')
        .populate('to', 'name email role')
        .sort({ createdAt: 1 })
        .lean(),
      Verification.find({ evidenceRef: evidence._id })
        .populate('performedBy', 'name email role')
        .sort({ createdAt: -1 })
        .lean(),
      verifyAuditChain(),
    ]);

    await appendAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'REPORT_EXPORT',
      evidenceId: evidence._id,
      details: { format: 'PDF', originalName: evidence.originalName },
    });

    streamEvidencePdfReport(res, {
      evidence,
      caseDoc,
      transfers,
      verifications,
      auditStatus,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
