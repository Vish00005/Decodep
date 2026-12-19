const express = require('express');
const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const { Evidence } = require('../models/Evidence');
const { Transfer } = require('../models/Transfer');
const { Verification } = require('../models/Verification');
const { User } = require('../models/User');
const { authenticate, authorize } = require('../middleware/auth');
const { computeFileSha256 } = require('../services/hashService');
const { appendAudit } = require('../services/auditService');
const { UPLOAD_DIR } = require('../config/env');

const router = express.Router();

const createTransferSchema = z.object({
  evidenceRef: z.string().min(1),
  toUserId: z.string().min(1),
  reason: z.string().min(3).max(500),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.evidenceRef) {
      filter.evidenceRef = req.query.evidenceRef;
    }
    if (req.query.box === 'inbox') {
      filter.to = req.user._id;
    } else if (req.query.box === 'outgoing') {
      filter.from = req.user._id;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const transfers = await Transfer.find(filter)
      .populate({
        path: 'evidenceRef',
        select: 'originalName sha256 status caseRef',
        populate: { path: 'caseRef', select: 'caseId title' },
      })
      .populate('from', 'name email role')
      .populate('to', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ transfers });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('Investigator', 'Custodian', 'Admin'), async (req, res, next) => {
  try {
    const parsed = createTransferSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid transfer request.' });
    }

    const { evidenceRef, toUserId, reason } = parsed.data;
    const evidence = await Evidence.findById(evidenceRef);
    if (!evidence) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    if (String(evidence.currentHolder) !== String(req.user._id) && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Only the current evidence holder can initiate a transfer.' });
    }

    const existingPending = await Transfer.findOne({ evidenceRef: evidence._id, status: 'PENDING' });
    if (existingPending) {
      return res.status(409).json({ error: 'This evidence item already has a pending transfer.' });
    }

    const recipient = await User.findById(toUserId);
    if (!recipient) {
      return res.status(404).json({ error: 'Recipient user not found.' });
    }

    if (String(recipient._id) === String(evidence.currentHolder)) {
      return res.status(400).json({ error: 'Recipient is already the current holder of this evidence.' });
    }

    const transfer = await Transfer.create({
      evidenceRef: evidence._id,
      from: evidence.currentHolder,
      to: recipient._id,
      reason: reason.trim(),
      status: 'PENDING',
    });

    evidence.status = 'Pending Transfer';
    await evidence.save();

    await appendAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'TRANSFER_REQUEST',
      evidenceId: evidence._id,
      details: {
        transferId: String(transfer._id),
        from: String(evidence.currentHolder),
        to: String(recipient._id),
        toName: recipient.name,
        reason: transfer.reason,
      },
    });

    const populated = await Transfer.findById(transfer._id)
      .populate('from', 'name email role')
      .populate('to', 'name email role')
      .populate('evidenceRef', 'originalName sha256 status');

    res.status(201).json({ transfer: populated });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/acknowledge',
  authenticate,
  authorize('Custodian', 'Investigator', 'Admin'),
  async (req, res, next) => {
    try {
      const transfer = await Transfer.findById(req.params.id);
      if (!transfer) {
        return res.status(404).json({ error: 'Transfer record not found.' });
      }
      if (transfer.status !== 'PENDING') {
        return res.status(400).json({ error: `Transfer is already ${transfer.status}.` });
      }
      if (String(transfer.to) !== String(req.user._id)) {
        return res.status(403).json({ error: 'Only the designated recipient can acknowledge this transfer.' });
      }

      const evidence = await Evidence.findById(transfer.evidenceRef);
      if (!evidence) {
        return res.status(404).json({ error: 'Evidence item not found.' });
      }

      const filePath = path.join(UPLOAD_DIR, evidence.storedName);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Stored evidence file is missing from disk.' });
      }

      const computedHash = await computeFileSha256(filePath);
      const passed = computedHash === evidence.sha256;

      await Verification.create({
        evidenceRef: evidence._id,
        performedBy: req.user._id,
        result: passed ? 'PASS' : 'FAIL',
        expectedHash: evidence.sha256,
        computedHash,
        verificationType: 'HANDOVER',
      });

      transfer.status = 'ACKNOWLEDGED';
      transfer.resolvedAt = new Date();
      transfer.integrityAtHandover = { passed, computedHash };
      await transfer.save();

      evidence.currentHolder = transfer.to;
      evidence.status = passed ? 'Verified' : 'TAMPERED';
      await evidence.save();

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'TRANSFER_ACKNOWLEDGE',
        evidenceId: evidence._id,
        details: {
          transferId: String(transfer._id),
          handoverIntegrityPassed: passed,
          computedHash,
        },
      });

      const populated = await Transfer.findById(transfer._id)
        .populate('from', 'name email role')
        .populate('to', 'name email role')
        .populate('evidenceRef', 'originalName sha256 status');

      res.json({ transfer: populated, evidenceStatus: evidence.status });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/reject',
  authenticate,
  authorize('Custodian', 'Investigator', 'Admin'),
  async (req, res, next) => {
    try {
      const transfer = await Transfer.findById(req.params.id);
      if (!transfer) {
        return res.status(404).json({ error: 'Transfer record not found.' });
      }
      if (transfer.status !== 'PENDING') {
        return res.status(400).json({ error: `Transfer is already ${transfer.status}.` });
      }
      if (String(transfer.to) !== String(req.user._id)) {
        return res.status(403).json({ error: 'Only the designated recipient can reject this transfer.' });
      }

      const evidence = await Evidence.findById(transfer.evidenceRef);
      transfer.status = 'REJECTED';
      transfer.resolvedAt = new Date();
      await transfer.save();

      if (evidence) {
        const lastFail = await Verification.findOne({ evidenceRef: evidence._id }).sort({ createdAt: -1 });
        evidence.status = lastFail && lastFail.result === 'FAIL' ? 'TAMPERED' : 'Verified';
        await evidence.save();
      }

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'TRANSFER_REJECT',
        evidenceId: transfer.evidenceRef,
        details: { transferId: String(transfer._id) },
      });

      res.json({ transfer });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/cancel',
  authenticate,
  authorize('Investigator', 'Custodian', 'Admin'),
  async (req, res, next) => {
    try {
      const transfer = await Transfer.findById(req.params.id);
      if (!transfer) {
        return res.status(404).json({ error: 'Transfer record not found.' });
      }
      if (transfer.status !== 'PENDING') {
        return res.status(400).json({ error: `Transfer is already ${transfer.status}.` });
      }
      if (String(transfer.from) !== String(req.user._id) && req.user.role !== 'Admin') {
        return res.status(403).json({ error: 'Only the sender or Admin can cancel this transfer.' });
      }

      const evidence = await Evidence.findById(transfer.evidenceRef);
      transfer.status = 'CANCELLED';
      transfer.resolvedAt = new Date();
      await transfer.save();

      if (evidence) {
        const lastFail = await Verification.findOne({ evidenceRef: evidence._id }).sort({ createdAt: -1 });
        evidence.status = lastFail && lastFail.result === 'FAIL' ? 'TAMPERED' : 'Verified';
        await evidence.save();
      }

      await appendAudit({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: 'TRANSFER_CANCEL',
        evidenceId: transfer.evidenceRef,
        details: { transferId: String(transfer._id) },
      });

      res.json({ transfer });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
