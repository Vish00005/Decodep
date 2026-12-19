const crypto = require('crypto');
const fs = require('fs');

/**
 * Compute SHA-256 of a file on disk using streaming (handles large files safely).
 */
function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

/**
 * Compute SHA-256 of a readable stream without writing to disk.
 */
function computeStreamSha256(stream) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

/**
 * Compute SHA-256 of a string or Buffer.
 */
function computeSha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Inspect magic bytes of a file on disk so we do not blindly trust client-supplied MIME types.
 */
async function detectMimeType(filePath) {
  const fd = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(512);
    const { bytesRead } = await fd.read(buffer, 0, 512, 0);
    const slice = buffer.subarray(0, bytesRead);

    if (bytesRead >= 4 && slice[0] === 0x25 && slice[1] === 0x50 && slice[2] === 0x44 && slice[3] === 0x46) {
      return 'application/pdf';
    }
    if (bytesRead >= 8 && slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47) {
      return 'image/png';
    }
    if (bytesRead >= 3 && slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff) {
      return 'image/jpeg';
    }
    if (bytesRead >= 4 && slice[0] === 0x47 && slice[1] === 0x49 && slice[2] === 0x46 && slice[3] === 0x38) {
      return 'image/gif';
    }
    if (bytesRead >= 4 && slice[0] === 0x50 && slice[1] === 0x4b && slice[2] === 0x03 && slice[3] === 0x04) {
      return 'application/zip';
    }
    if (bytesRead >= 12 && slice.subarray(0, 4).toString('ascii') === 'RIFF' && slice.subarray(8, 12).toString('ascii') === 'WAVE') {
      return 'audio/wav';
    }

    // Check if printable UTF-8/ASCII text
    let isText = true;
    for (let i = 0; i < bytesRead; i++) {
      const b = slice[i];
      if (b === 0) {
        isText = false;
        break;
      }
    }
    if (isText) {
      const text = slice.toString('utf8').trimStart();
      if (text.startsWith('{') || text.startsWith('[')) {
        return 'application/json';
      }
      return 'text/plain';
    }

    return 'application/octet-stream';
  } finally {
    await fd.close();
  }
}

module.exports = {
  computeFileSha256,
  computeStreamSha256,
  computeSha256,
  detectMimeType,
};
