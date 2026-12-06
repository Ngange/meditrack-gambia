// Brings the database up to date. Safe to run on every start.
//   node scripts/migrate.js              run what has not run yet
//   node scripts/migrate.js --baseline   an existing database that already has everything up to now: just record it
//
// It reads docs/schema: meditrack_schema.sql first (only on an empty database), then 001_..., 002_... in order.
// What has run is remembered in the schema_migrations table.
//
// First administrator: if BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD are set and no admin exists yet, one is
// created, and must choose a new password at first login. Remove both variables afterwards.
const fs = require('fs');
const path = require('path');
const argon2 = require('argon2');
const pool = require('../src/config/db');

const dir = process.env.SCHEMA_DIR || path.resolve(__dirname, '../../docs/schema');

(async () => {
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const numbered = fs.readdirSync(dir).filter((f) => /^\d{3}_.*\.sql$/.test(f)).sort();
    const baseline = process.argv.includes('--baseline');

    const hasUsers = (await pool.query("SELECT to_regclass('public.users') AS t")).rows[0].t !== null;
    const plan = [];
    if (!done.has('meditrack_schema.sql') && !hasUsers) plan.push('meditrack_schema.sql');
    else if (!done.has('meditrack_schema.sql')) done.add('meditrack_schema.sql'), await pool.query("INSERT INTO schema_migrations (name) VALUES ('meditrack_schema.sql') ON CONFLICT DO NOTHING");
    for (const f of numbered) if (!done.has(f)) plan.push(f);

    for (const name of plan) {
      if (baseline) {
        console.log(`recorded ${name}`);
      } else {
        console.log(`running ${name}`);
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(fs.readFileSync(path.join(dir, name), 'utf8'));
          await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          throw new Error(`${name} failed: ${err.message}`);
        } finally {
          client.release();
        }
        continue;
      }
      await pool.query('INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
    }
    console.log(plan.length ? 'Database is up to date.' : 'Database already up to date.');

    const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
    if (email && password) {
      const has = (await pool.query("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1")).rows.length > 0;
      if (has) console.log('An administrator already exists. You can remove BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.');
      else if (password.length < 8) console.error('BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters.');
      else {
        await pool.query("INSERT INTO users (email, password_hash, role, must_change_password) VALUES ($1, $2, 'admin', true)", [email, await argon2.hash(password)]);
        console.log(`Administrator ${email} created. Log in, choose a new password, then remove the BOOTSTRAP_ variables.`);
      }
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
