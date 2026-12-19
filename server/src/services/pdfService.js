const PDFDocument = require('pdfkit');

/**
 * Generate a Chain of Custody PDF report and stream it to the Express response.
 */
function streamEvidencePdfReport(res, { evidence, caseDoc, transfers, verifications, auditStatus }) {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });

  const safeFilename = `custody-report-${evidence.caseRef?.caseId || 'evidence'}-${evidence._id}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

  doc.pipe(res);

  // Header
  doc
    .fontSize(18)
    .fillColor('#F97316')
    .text('EVIDENCECHAIN', { continued: true })
    .fillColor('#111827')
    .text('  |  Chain of Custody Report');

  doc
    .fontSize(9)
    .fillColor('#B91C1C')
    .text('DEMO - Synthetic evidence only. Not for real legal proceedings.')
    .fillColor('#4B5563')
    .text(`Generated At: ${new Date().toISOString()}`)
    .moveDown(1);

  drawDivider(doc);

  // Section 1: Case Information
  sectionTitle(doc, '1. Case Information');
  keyValue(doc, 'Case ID', caseDoc?.caseId || 'N/A');
  keyValue(doc, 'Case Title', caseDoc?.title || 'N/A');
  keyValue(doc, 'Description', caseDoc?.description || 'N/A');
  doc.moveDown(0.6);

  // Section 2: Evidence & Cryptographic Fingerprint
  sectionTitle(doc, '2. Evidence Details & SHA-256 Fingerprint');
  keyValue(doc, 'Evidence ID', String(evidence._id));
  keyValue(doc, 'Original Filename', evidence.originalName);
  keyValue(doc, 'Stored Filename', evidence.storedName);
  keyValue(doc, 'MIME Type', evidence.mimeType);
  keyValue(doc, 'File Size', `${evidence.size} bytes`);
  keyValue(doc, 'SHA-256 Hash', evidence.sha256);
  keyValue(doc, 'Collected By', evidence.collectedBy);
  keyValue(doc, 'Collected At', new Date(evidence.collectedAt).toISOString());
  keyValue(
    doc,
    'Current Holder',
    evidence.currentHolder
      ? `${evidence.currentHolder.name} (${evidence.currentHolder.role})`
      : 'N/A'
  );
  keyValue(doc, 'Current Status', evidence.status);
  doc.moveDown(0.6);

  // Section 3: Chain of Custody Timeline
  sectionTitle(doc, '3. Chain of Custody Transfers');
  if (!transfers || transfers.length === 0) {
    doc.fontSize(10).fillColor('#6B7280').text('No custody transfers recorded. Held by initial uploader.');
  } else {
    transfers.forEach((t, idx) => {
      const fromName = t.from ? `${t.from.name} (${t.from.role})` : String(t.from);
      const toName = t.to ? `${t.to.name} (${t.to.role})` : String(t.to);
      const handoverText =
        t.integrityAtHandover && t.integrityAtHandover.passed !== null
          ? `Handover Check: ${t.integrityAtHandover.passed ? 'PASS' : 'FAIL'} (${t.integrityAtHandover.computedHash})`
          : 'Handover Check: N/A';

      doc
        .fontSize(10)
        .fillColor('#111827')
        .text(`#${idx + 1} [${t.status}] ${fromName} -> ${toName}`)
        .fontSize(9)
        .fillColor('#374151')
        .text(`   Reason: ${t.reason}`)
        .text(
          `   Requested: ${new Date(t.createdAt).toISOString()} | Resolved: ${
            t.resolvedAt ? new Date(t.resolvedAt).toISOString() : 'Pending'
          }`
        )
        .text(`   ${handoverText}`)
        .moveDown(0.35);
    });
  }
  doc.moveDown(0.6);

  // Section 4: Integrity Verification History
  sectionTitle(doc, '4. Integrity Verification History');
  if (!verifications || verifications.length === 0) {
    doc.fontSize(10).fillColor('#6B7280').text('No manual or handover verifications recorded.');
  } else {
    verifications.forEach((v, idx) => {
      const actor = v.performedBy ? `${v.performedBy.name} (${v.performedBy.role})` : String(v.performedBy);
      doc
        .fontSize(10)
        .fillColor(v.result === 'PASS' ? '#047857' : '#B91C1C')
        .text(`#${idx + 1} [${v.result}] (${v.verificationType}) by ${actor}`)
        .fontSize(8.5)
        .fillColor('#374151')
        .text(`   Timestamp: ${new Date(v.createdAt).toISOString()}`)
        .text(`   Expected:  ${v.expectedHash}`)
        .text(`   Computed:  ${v.computedHash}`)
        .moveDown(0.35);
    });
  }
  doc.moveDown(0.6);

  // Section 5: Audit Log Hash-Chain Status
  sectionTitle(doc, '5. Tamper-Evident Audit Chain Status');
  doc
    .fontSize(10)
    .fillColor(auditStatus.valid ? '#047857' : '#B91C1C')
    .text(`Chain Integrity: ${auditStatus.valid ? 'VALID (INTACT)' : 'BROKEN (TAMPERING DETECTED)'}`)
    .fontSize(9)
    .fillColor('#374151')
    .text(`Total Audit Entries: ${auditStatus.totalEntries}`)
    .text(`First Broken Index: ${auditStatus.firstBrokenIndex !== null ? auditStatus.firstBrokenIndex : 'None'}`)
    .text(`Verification Detail: ${auditStatus.reason}`)
    .text(`Checked At: ${auditStatus.checkedAt}`);

  doc.end();
}

function drawDivider(doc) {
  doc
    .strokeColor('#E5E7EB')
    .lineWidth(1)
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .stroke()
    .moveDown(0.8);
}

function sectionTitle(doc, title) {
  doc.fontSize(12).fillColor('#111827').text(title, { underline: false }).moveDown(0.3);
}

function keyValue(doc, label, value) {
  doc
    .fontSize(9.5)
    .fillColor('#4B5563')
    .text(`${label}: `, { continued: true })
    .fillColor('#111827')
    .text(String(value));
}

module.exports = { streamEvidencePdfReport };
