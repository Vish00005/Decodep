const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');
const { PORT, MAX_UPLOAD_MB } = require('./config/env');
const { connectDB } = require('./config/db');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const caseRoutes = require('./routes/cases');
const evidenceRoutes = require('./routes/evidence');
const transferRoutes = require('./routes/transfers');
const auditRoutes = require('./routes/audit');
const reportRoutes = require('./routes/reports');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'EvidenceChain API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/evidence', evidenceRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/reports', reportRoutes);

// Centralized error handler
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `File exceeds maximum upload limit of ${MAX_UPLOAD_MB} MB.` });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource ID format.' });
  }

  console.error('[API Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[Server] EvidenceChain API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
