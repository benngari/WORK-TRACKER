require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const connectDB = require('./config/db');

const app = express();
app.set('trust proxy', 1);

connectDB();

app.use(compression());

const allowedOrigins = (process.env.CLIENT_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.warn('CORS blocked origin:', origin);
        callback(null, false);
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api', require('./middleware/audit'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/sites', require('./routes/sites'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/mpesa', require('./routes/mpesa'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/transport', require('./routes/transport'));
app.use('/api/historical', require('./routes/historical'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/ask', require('./routes/ask'));
app.use('/api/search', require('./routes/search'));
app.use('/api/backup', require('./routes/backup'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/profit', require('./routes/profit'));
app.use('/api/summary', require('./routes/summary'));
app.use('/api/checks', require('./routes/checks'));
app.use('/api/income', require('./routes/income'));
app.use('/api/casuals', require('./routes/casuals'));
app.use('/api/casual-work', require('./routes/casualWork'));
app.use('/api/casual-pay', require('./routes/casualPay'));

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Server error', error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});