const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { UPLOAD_DIR, MAX_UPLOAD_MB } = require('../config/env');
const { computeStreamSha256 } = require('../services/hashService');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/**
 * Custom Multer storage engine that streams uploaded bytes to disk with a
 * randomized filename while simultaneously computing SHA-256 in a single pass.
 */
const hashingDiskStorage = {
  _handleFile(req, file, cb) {
    const storedName = `${crypto.randomUUID()}.bin`;
    const fullPath = path.join(UPLOAD_DIR, storedName);
    const writeStream = fs.createWriteStream(fullPath);
    const hash = crypto.createHash('sha256');
    let size = 0;

    file.stream.on('data', (chunk) => {
      size += chunk.length;
      hash.update(chunk);
    });

    file.stream.on('error', (err) => {
      writeStream.destroy();
      fs.unlink(fullPath, () => {});
      cb(err);
    });

    writeStream.on('error', (err) => {
      cb(err);
    });

    writeStream.on('finish', () => {
      cb(null, {
        storedName,
        path: fullPath,
        size,
        sha256: hash.digest('hex'),
      });
    });

    file.stream.pipe(writeStream);
  },

  _removeFile(req, file, cb) {
    if (file && file.path) {
      fs.unlink(file.path, cb);
    } else {
      cb(null);
    }
  },
};

/**
 * Custom Multer storage engine that hashes an incoming file stream WITHOUT storing it to disk.
 * Used for "Verify an external copy".
 */
const hashOnlyStorage = {
  _handleFile(req, file, cb) {
    let size = 0;
    const hash = crypto.createHash('sha256');

    file.stream.on('data', (chunk) => {
      size += chunk.length;
      hash.update(chunk);
    });

    file.stream.on('end', () => {
      cb(null, {
        size,
        sha256: hash.digest('hex'),
      });
    });

    file.stream.on('error', (err) => cb(err));
  },

  _removeFile(req, file, cb) {
    cb(null);
  },
};

const maxFileSizeBytes = MAX_UPLOAD_MB * 1024 * 1024;

const uploadEvidenceMiddleware = multer({
  storage: hashingDiskStorage,
  limits: { fileSize: maxFileSizeBytes },
});

const verifyExternalMiddleware = multer({
  storage: hashOnlyStorage,
  limits: { fileSize: maxFileSizeBytes },
});

module.exports = {
  uploadEvidenceMiddleware,
  verifyExternalMiddleware,
  computeStreamSha256,
};
