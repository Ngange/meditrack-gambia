const crypto = require('crypto');
const pool = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const mailer = require('./mailer');

const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const COOLDOWN_SECONDS = 60;

// Only a keyed hash of the code is stored, so a copy of the table does not reveal live codes.
const hashCode = (userId, code) => crypto.createHmac('sha256', env.jwtSecret).update(`${userId}:${code}`).digest('hex');

// Makes a new 6-digit code (replacing any older one) and emails it.
// Returns true if the email went out. Throws 429 if a code was sent less than a minute ago.
async function issue(userId, email) {
  const cur = (await pool.query('SELECT last_sent_at FROM email_verifications WHERE user_id = $1', [userId])).rows[0];
  if (cur && Date.now() - new Date(cur.last_sent_at).getTime() < COOLDOWN_SECONDS * 1000) {
    throw new AppError(429, 'Wait a minute before asking for another code.');
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await pool.query(
    `INSERT INTO email_verifications (user_id, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, now() + interval '${CODE_MINUTES} minutes', 0, now())
     ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0, last_sent_at = now()`,
    [userId, hashCode(userId, code)],
  );
  try {
    await mailer.send({
      to: email,
      subject: `Your MediTrack code: ${code}`,
      text: `Your MediTrack Gambia verification code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you did not register, ignore this email.`,
      html: `<p>Your MediTrack Gambia verification code is</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for ${CODE_MINUTES} minutes. If you did not register, ignore this email.</p>`,
    });
    return true;
  } catch (err) {
    console.error('Could not send the verification email:', err.message);
    return false;
  }
}

// Checks the code. On success the account is marked verified. The caller signs in afterwards with the password.
async function verify(email, code) {
  const wrong = new AppError(400, 'That code is not right or has expired. Ask for a new one.');
  const user = (await pool.query('SELECT user_id, email_verified_at FROM users WHERE email = $1', [email])).rows[0];
  if (!user || user.email_verified_at) throw wrong;
  // The attempt is counted first, so parallel guesses cannot beat the limit.
  const row = (
    await pool.query('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = $1 RETURNING code_hash, expires_at, attempts', [user.user_id])
  ).rows[0];
  if (!row) throw wrong;
  if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'That code has expired. Ask for a new one.');
  if (row.attempts > MAX_TRIES) throw new AppError(429, 'Too many wrong tries. Ask for a new code.');
  const given = Buffer.from(hashCode(user.user_id, code));
  const real = Buffer.from(row.code_hash);
  if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) {
    const left = MAX_TRIES - row.attempts;
    throw new AppError(400, left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.');
  }
  await pool.query('UPDATE users SET email_verified_at = now() WHERE user_id = $1', [user.user_id]);
  await pool.query('DELETE FROM email_verifications WHERE user_id = $1', [user.user_id]);
  return { verified: true };
}

// Always answers the same, so it cannot be used to find out which emails have accounts.
async function resend(email) {
  const user = (await pool.query('SELECT user_id, email FROM users WHERE email = $1 AND email_verified_at IS NULL', [email])).rows[0];
  if (user) await issue(user.user_id, user.email).catch((err) => { if (!(err instanceof AppError)) throw err; });
  return { sent: true };
}

module.exports = { issue, verify, resend, CODE_MINUTES };
