const express = require('express');
const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const { Case } = require('../models/Case');
const { Evidence } = require('../models/Evidence');
const { Transfer } = require('../models/Transfer');
const { Verification } = require('../models/Verification');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadEvidenceMiddleware, verifyExternalMiddleware } = require('../middleware/upload');
const { computeFileSha256, detectMimeType } = require('../services/hashService');
const { appendAudit } = require('../services/auditService');
const { UPLOAD_DIR } = require('../config/env');

const router = express.Router();

const uploadMetaSchema = z.object({
  caseRef: z.string().min(1),
  description: z.string().min(3).max(2000),
  collectedBy: z.string().min(2).max(120),
  collectedAt: z.string().min(1),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.caseRef) filter.caseRef = req.query.caseRef;
    if (req.query.status) filter.status = req.query.status;

    const evidence = await Evidence.find(filter)
      .populate('caseRef', 'caseId title')
      .populate('currentHolder', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ evidence });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  authorize('Investigator', 'Admin'),
  uploadEvidenceMiddleware.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Evidence file is required.' });
      }

      const parsed = uploadMetaSchema.safeParse(req.body);
      if (!parsed.success) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid metadata.' });
      }

      const caseDoc = await Case.findById(parsed.data.caseRef);
      if (!caseDoc) {
        fs.unlink(req.file.path, () => {});
        return res.status(404).json({ error: 'Referenced case not found.' });
      }

      const detectedMime = await detectMimeType(req.file.path);
      const safeOriginalName = path.basename(req.file.originalname || 'evidence.bin');

      const evidence = await Evidence.create({
        caseRef: caseDoc._id,
        originalName: safeOriginalName,
        storedName: req.file.storedName,
        mimeType: detectedMime,
        size: req.file.size,
        sha256: req.file.sha256,
        description: parsed.data.description.trim(),
        collectedBy: parsed.data.collectedBy.trim(),
        collectedAt: new Date(parsed.data.collectedAt),
        currentHolder: req.user._id,
        status: 'Verified',
      });

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'UPLOAD',
        evidenceId: evidence._id,
        details: {
          caseId: caseDoc.caseId,
          originalName: evidence.originalName,
          sha256: evidence.sha256,
          size: evidence.size,
        },
      });

      const populated = await Evidence.findById(evidence._id)
        .populate('caseRef', 'caseId title')
        .populate('currentHolder', 'name email role');

      res.status(201).json({ evidence: populated });
    } catch (err) {
      if (req.file && req.file.path) {
        fs.unlink(req.file.path, () => {});
      }
      next(err);
    }
  }
);

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const evidence = await Evidence.findById(req.params.id)
      .populate('caseRef', 'caseId title description')
      .populate('currentHolder', 'name email role')
      .lean();

    if (!evidence) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    const [transfers, verifications] = await Promise.all([
      Transfer.find({ evidenceRef: evidence._id })
        .populate('from', 'name email role')
        .populate('to', 'name email role')
        .sort({ createdAt: 1 })
        .lean(),
      Verification.find({ evidenceRef: evidence._id })
        .populate('performedBy', 'name email role')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    await appendAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'VIEW',
      evidenceId: evidence._id,
      details: { originalName: evidence.originalName },
    });

    res.json({ evidence, transfers, verifications });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', authenticate, async (req, res, next) => {
  try {
    const evidence = await Evidence.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    const filePath = path.join(UPLOAD_DIR, evidence.storedName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Stored evidence file is missing from disk.' });
    }

    res.download(filePath, evidence.originalName);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/verify',
  authenticate,
  authorize('Investigator', 'Custodian', 'Court Officer', 'Admin'),
  async (req, res, next) => {
    try {
      const evidence = await Evidence.findById(req.params.id);
      if (!evidence) {
        return res.status(404).json({ error: 'Evidence item not found.' });
      }

      const filePath = path.join(UPLOAD_DIR, evidence.storedName);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Stored evidence file is missing from disk.' });
      }

      const computedHash = await computeFileSha256(filePath);
      const passed = computedHash === evidence.sha256;
      const result = passed ? 'PASS' : 'FAIL';

      const verification = await Verification.create({
        evidenceRef: evidence._id,
        performedBy: req.user._id,
        result,
        expectedHash: evidence.sha256,
        computedHash,
        verificationType: 'STORED',
      });

      const hasPendingTransfer = await Transfer.exists({
        evidenceRef: evidence._id,
        status: 'PENDING',
      });

      if (!passed) {
        evidence.status = 'TAMPERED';
      } else if (!hasPendingTransfer) {
        evidence.status = 'Verified';
      }
      await evidence.save();

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'VERIFY',
        evidenceId: evidence._id,
        details: {
          result,
          expectedHash: evidence.sha256,
          computedHash,
        },
      });

      const populatedVerification = await Verification.findById(verification._id).populate(
        'performedBy',
        'name email role'
      );

      res.json({
        verification: populatedVerification,
        evidenceStatus: evidence.status,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/verify-external',
  authenticate,
  authorize('Investigator', 'Custodian', 'Court Officer', 'Admin'),
  verifyExternalMiddleware.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'External file copy is required for verification.' });
      }

      const evidence = await Evidence.findById(req.params.id);
      if (!evidence) {
        return res.status(404).json({ error: 'Evidence item not found.' });
      }

      const computedHash = req.file.sha256;
      const passed = computedHash === evidence.sha256;
      const result = passed ? 'PASS' : 'FAIL';

      const verification = await Verification.create({
        evidenceRef: evidence._id,
        performedBy: req.user._id,
        result,
        expectedHash: evidence.sha256,
        computedHash,
        verificationType: 'EXTERNAL',
      });

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'VERIFY_EXTERNAL',
        evidenceId: evidence._id,
        details: {
          result,
          externalFilename: path.basename(req.file.originalname || 'external-copy'),
          expectedHash: evidence.sha256,
          computedHash,
        },
      });

      const populatedVerification = await Verification.findById(verification._id).populate(
        'performedBy',
        'name email role'
      );

      res.json({
        verification: populatedVerification,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
