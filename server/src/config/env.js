const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(PROJECT_ROOT, process.env.UPLOAD_DIR)
  : path.resolve(PROJECT_ROOT, 'uploads');

module.exports = {
  PORT: parseInt(process.env.PORT || '5050', 10),
  MONGO_URI: process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/evidencechain',
  JWT_SECRET: process.env.JWT_SECRET || 'evidencechain_dev_secret_key',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '12h',
  UPLOAD_DIR,
  MAX_UPLOAD_MB: parseInt(process.env.MAX_UPLOAD_MB || '25', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
};
