const express = require('express');
const { z } = require('zod');
const { Case } = require('../models/Case');
const { Evidence } = require('../models/Evidence');
const { authenticate, authorize } = require('../middleware/auth');
const { appendAudit } = require('../services/auditService');

const router = express.Router();

const createCaseSchema = z.object({
  caseId: z.string().min(2).max(40),
  title: z.string().min(3).max(150),
  description: z.string().min(5).max(2000),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const cases = await Case.find()
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    const counts = await Evidence.aggregate([
      { $group: { _id: '$caseRef', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

    const enriched = cases.map((c) => ({
      ...c,
      evidenceCount: countMap[String(c._id)] || 0,
    }));

    res.json({ cases: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('Investigator', 'Admin'), async (req, res, next) => {
  try {
    const parsed = createCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid case data.' });
    }

    const normalizedCaseId = parsed.data.caseId.trim().toUpperCase();
    const existing = await Case.findOne({ caseId: normalizedCaseId });
    if (existing) {
      return res.status(409).json({ error: `Case ID ${normalizedCaseId} already exists.` });
    }

    const newCase = await Case.create({
      caseId: normalizedCaseId,
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      createdBy: req.user._id,
    });

    await appendAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CASE_CREATE',
      details: { caseRef: String(newCase._id), caseId: newCase.caseId, title: newCase.title },
    });

    const populated = await Case.findById(newCase._id).populate('createdBy', 'name email role');
    res.status(201).json({ case: populated });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const caseDoc = await Case.findById(req.params.id).populate('createdBy', 'name email role').lean();
    if (!caseDoc) {
      return res.status(404).json({ error: 'Case not found.' });
    }

    const evidence = await Evidence.find({ caseRef: caseDoc._id })
      .populate('currentHolder', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ case: caseDoc, evidence });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
