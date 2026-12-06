require('dotenv').config();

const required = ['DATABASE_URL', 'JWT_SECRET', 'MEDITRACK_MASTER_KEY'];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    console.error('Copy .env.example to .env and fill in real values.');
    process.exit(1);
  }
}

const path = require('path');

module.exports = {
  port: process.env.PORT || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  masterKey: process.env.MEDITRACK_MASTER_KEY,
  // Where encrypted document files are kept (outside the database). Never serve this folder.
  // Where the web app lives. Share links are built from it: <PUBLIC_WEB_URL>/s/<token>.
  publicWebUrl: (process.env.PUBLIC_WEB_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  // Set TRUST_PROXY=1 behind a reverse proxy so the audit log records the visitor's real IP, not the proxy's.
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false,
  isProduction: process.env.NODE_ENV === 'production',
  // Who may call the API from a browser: a comma-separated list of web addresses. Empty means anyone (local development).
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean),
  // 'db' keeps uploaded documents in PostgreSQL (for hosts whose disk is wiped on restart); 'disk' uses uploadDir.
  storageDriver: process.env.STORAGE_DRIVER === 'db' ? 'db' : 'disk',
  // New accounts must enter an emailed code first. EMAIL_VERIFICATION=off turns it off (local testing only).
  emailVerification: process.env.EMAIL_VERIFICATION !== 'off',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  // Brevo (https://www.brevo.com) sends the emails over HTTPS. With no key the message is printed in the console instead.
  brevoApiKey: process.env.BREVO_API_KEY || '',
  mailFromEmail: process.env.MAIL_FROM_EMAIL || '',
  mailFromName: process.env.MAIL_FROM_NAME || 'MediTrack Gambia',
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'storage'),
};
