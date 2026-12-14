const crypto = require('crypto');
const argon2 = require('argon2');
const pool = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const mailer = require('./mailer');
const deviceService = require('./deviceService');

const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const COOLDOWN_SECONDS = 60;

// Keyed hash, and a different prefix from the registration codes so the two can never be swapped.
const hashCode = (userId, code) => crypto.createHmac('sha256', env.jwtSecret).update(`reset:${userId}:${code}`).digest('hex');

// Always answers the same, whether or not the email has an account, so it cannot be used to find accounts.
// Only active patient and doctor accounts get a code; admins recover through another admin.
async function request(email) {
  const user = (
    await pool.query(
      `SELECT user_id, email FROM users
        WHERE email = $1 AND role IN ('patient', 'provider') AND status = 'active' AND email_verified_at IS NOT NULL`,
      [email],
    )
  ).rows[0];
  if (!user) return { sent: true };
  const cur = (await pool.query('SELECT last_sent_at FROM password_resets WHERE user_id = $1', [user.user_id])).rows[0];
  if (cur && Date.now() - new Date(cur.last_sent_at).getTime() < COOLDOWN_SECONDS * 1000) return { sent: true };
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await pool.query(
    `INSERT INTO password_resets (user_id, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, now() + interval '${CODE_MINUTES} minutes', 0, now())
     ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0, last_sent_at = now()`,
    [user.user_id, hashCode(user.user_id, code)],
  );
  try {
    await mailer.send({
      to: user.email,
      subject: `MediTrack password reset code: ${code}`,
      text: `Your MediTrack Gambia password reset code is ${code}.\n\nIt works for ${CODE_MINUTES} minutes. If you did not ask to reset your password, ignore this email: your password has not changed.`,
      html: `<p>Your MediTrack Gambia password reset code is</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>It works for ${CODE_MINUTES} minutes. If you did not ask to reset your password, ignore this email: your password has not changed.</p>`,
    });
  } catch (err) {
    console.error('Could not send the password reset email:', err.message);
  }
  return { sent: true };
}

// Checks the code and sets the new password. The person then signs in with it.
async function reset({ email, code, newPassword }) {
  const wrong = new AppError(400, 'That code is not right or has expired. Ask for a new one.');
  const user = (
    await pool.query(`SELECT user_id FROM users WHERE email = $1 AND role IN ('patient', 'provider') AND status = 'active'`, [email])
  ).rows[0];
  if (!user) throw wrong;
  // The attempt is counted first, so parallel guesses cannot beat the limit.
  const row = (
    await pool.query('UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = $1 RETURNING code_hash, expires_at, attempts', [user.user_id])
  ).rows[0];
  if (!row) throw wrong;
  if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'That code has expired. Ask for a new one.');
  if (row.attempts > MAX_TRIES) throw new AppError(400, 'Too many wrong tries. Ask for a new code.');
  const given = Buffer.from(hashCode(user.user_id, code));
  const real = Buffer.from(row.code_hash);
  if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) {
    const left = MAX_TRIES - row.attempts;
    throw new AppError(400, left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.');
  }
  // Used once; delete first so the same code cannot be replayed.
  const used = await pool.query('DELETE FROM password_resets WHERE user_id = $1 AND code_hash = $2', [user.user_id, row.code_hash]);
  if (!used.rowCount) throw wrong;
  await pool.query(
    `UPDATE users SET password_hash = $2, must_change_password = false, password_changed_at = now(),
            email_verified_at = COALESCE(email_verified_at, now())
      WHERE user_id = $1`,
    [user.user_id, await argon2.hash(newPassword)],
  );
  await deviceService.revokeAllForUser(user.user_id);
  return { reset: true };
}

module.exports = { request, reset, CODE_MINUTES };
