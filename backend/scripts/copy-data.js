// Copies the data of one MediTrack database (for example your local one) into another (the hosted one).
// The source is only read. The target is emptied first (except its administrator accounts) and filled in ONE
// transaction, so either everything is copied or nothing changes.
//
//   SOURCE_DATABASE_URL   where to copy from. Default: DATABASE_URL from backend/.env (your local database).
//   TARGET_DATABASE_URL   where to copy to (the hosted database's EXTERNAL url). Required.
//   SOURCE_UPLOAD_DIR     your local folder of uploaded document files. Default: backend/storage (or UPLOAD_DIR).
//
//   npm run copy-data              shows what would be copied and changes nothing
//   npm run copy-data -- --yes     does it
//
// Notes:
// - Run the migrations on the target first (the hosted service does this on every start).
// - Administrator accounts are NOT copied. Whatever those admins did is credited to the target's own administrator.
// - Rows are copied through their text form, so timestamps keep every digit.
// - The target's MEDITRACK_MASTER_KEY must be the same as the key the source data was written with, or the copied
//   records cannot be read.
require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const { Client } = require('pg');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SKIP = new Set(['schema_migrations', 'email_verifications']); // codes in flight are not worth copying
const yes = process.argv.includes('--yes');

function connect(url, label) {
  let host = '';
  try { host = new URL(url).hostname; } catch { throw new Error(`${label} is not a valid database address.`); }
  const local = ['localhost', '127.0.0.1', '::1'].includes(host);
  const ssl = process.env[`${label}_SSL`] ? process.env[`${label}_SSL`] === 'true' : !local;
  const c = new Client({ connectionString: url, ...(ssl ? { ssl: { rejectUnauthorized: false } } : {}) });
  return c.connect().then(() => c);
}

const q = (id) => `"${id.replace(/"/g, '""')}"`;

async function columnsOf(c, table) {
  const { rows } = await c.query(
    `SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type
       FROM pg_attribute a
      WHERE a.attrelid = $1::regclass AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = ''
      ORDER BY a.attnum`, [`public.${q(table)}`]);
  return rows;
}

// Tables ordered so a table comes after every table it points to.
async function orderedTables(c) {
  const t = (await c.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).rows.map((r) => r.table_name);
  const fk = (await c.query(`SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace`)).rows;
  const strip = (s) => s.replace(/^public\./, '').replace(/^"|"$/g, '');
  const deps = Object.fromEntries(t.map((x) => [x, new Set()]));
  for (const f of fk) { const ch = strip(f.child), pa = strip(f.parent); if (ch !== pa && deps[ch]) deps[ch].add(pa); }
  const order = []; const seen = new Set(); const stack = new Set();
  const visit = (n) => {
    if (seen.has(n)) return;
    if (stack.has(n)) throw new Error(`Tables ${[...stack].join(', ')} point at each other; this script cannot order them.`);
    stack.add(n); deps[n].forEach(visit); stack.delete(n); seen.add(n); order.push(n);
  };
  t.forEach(visit);
  return order;
}

(async () => {
  const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL;
  const targetUrl = process.env.TARGET_DATABASE_URL;
  if (!sourceUrl) throw new Error('No source database. Set SOURCE_DATABASE_URL, or DATABASE_URL in backend/.env.');
  if (!targetUrl) throw new Error('Set TARGET_DATABASE_URL to the hosted database\'s External Database URL.');
  if (sourceUrl === targetUrl) throw new Error('The source and the target are the same database.');

  const src = await connect(sourceUrl, 'SOURCE');
  const dst = await connect(targetUrl, 'TARGET');
  const sHost = new URL(sourceUrl).hostname; const tHost = new URL(targetUrl).hostname;
  console.log(`From ${sHost}${new URL(sourceUrl).pathname}\n  to ${tHost}${new URL(targetUrl).pathname}\n`);

  try {
    // The target must already be migrated and have an administrator to keep.
    const mig = await dst.query("SELECT to_regclass('public.schema_migrations') AS t");
    if (!mig.rows[0].t) throw new Error('The target has no schema_migrations table. Start the hosted service once so it runs the migrations.');
    const adminRow = (await dst.query("SELECT user_id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1")).rows[0];
    if (!adminRow) throw new Error('The target has no administrator account. Create one first (BOOTSTRAP_ADMIN_* on Render), then run this again.');
    const targetAdmin = adminRow.user_id;
    const sourceAdmins = (await src.query("SELECT user_id::text AS id FROM users WHERE role = 'admin'")).rows.map((r) => r.id);
    const adminMap = new Map(sourceAdmins.map((id) => [id, targetAdmin]));

    const tables = (await orderedTables(dst)).filter((t) => !SKIP.has(t));
    const srcHas = new Set((await src.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).rows.map((r) => r.table_name));
    const plan = [];
    for (const table of tables) {
      if (!srcHas.has(table)) continue;
      const sc = await columnsOf(src, table);
      const tc = await columnsOf(dst, table);
      const tmap = new Map(tc.map((c) => [c.name, c.type]));
      const cols = sc.filter((c) => tmap.has(c.name)).map((c) => ({ name: c.name, type: tmap.get(c.name) }));
      const where = table === 'users' ? " WHERE role <> 'admin'" : '';
      const count = Number((await src.query(`SELECT count(*) AS n FROM ${q(table)}${where}`)).rows[0].n);
      plan.push({ table, cols, where, count });
    }

    const uploadDir = process.env.SOURCE_UPLOAD_DIR || process.env.UPLOAD_DIR || path.join(__dirname, '..', 'storage');
    let files = [];
    try { files = (await fs.readdir(uploadDir)).filter((f) => f.endsWith('.bin') && UUID.test(f.slice(0, -4))); } catch { /* no folder: nothing to copy */ }

    console.log('Will copy:');
    for (const p of plan) if (p.count) console.log(`  ${p.table.padEnd(24)} ${p.count}`);
    console.log(`  ${'document files'.padEnd(24)} ${files.length}  (from ${uploadDir})`);
    console.log(`\nThe target keeps its ${(await dst.query("SELECT count(*) AS n FROM users WHERE role='admin'")).rows[0].n} admin account(s). ` +
      `${sourceAdmins.length} source admin account(s) are not copied; their activity is credited to the target admin.`);
    const existing = Number((await dst.query("SELECT count(*) AS n FROM users WHERE role <> 'admin'")).rows[0].n);
    console.log(`The target currently holds ${existing} non-admin account(s) and their data. They will be ERASED first.`);

    if (!yes) { console.log('\nNothing was changed. Run again with --yes to copy.'); return; }

    await dst.query('BEGIN');
    // Empty everything except the target's admin accounts.
    const wipe = [...tables].reverse().filter((t) => t !== 'users');
    if (wipe.length) await dst.query(`TRUNCATE ${wipe.map(q).join(', ')}`);
    await dst.query("DELETE FROM users WHERE role <> 'admin'");
    // The copy must not re-number sync versions or write tombstones: switch the tables' own triggers off meanwhile.
    for (const p of plan) await dst.query(`ALTER TABLE ${q(p.table)} DISABLE TRIGGER USER`);

    for (const p of plan) {
      if (!p.count) continue;
      const names = p.cols.map((c) => q(c.name)).join(', ');
      const select = p.cols.map((c) => `${q(c.name)}::text`).join(', ');
      const params = p.cols.map((c, i) => `$${i + 1}::${c.type}`).join(', ');
      const insert = `INSERT INTO ${q(p.table)} (${names}) VALUES (${params})`;
      const { rows } = await src.query({ text: `SELECT ${select} FROM ${q(p.table)}${p.where}`, rowMode: 'array' });
      for (const row of rows) {
        await dst.query(insert, row.map((v) => (v !== null && adminMap.has(v) ? adminMap.get(v) : v)));
      }
    }

    for (const f of files) {
      const data = await fs.readFile(path.join(uploadDir, f));
      await dst.query('INSERT INTO stored_files (file_key, data) VALUES ($1, $2) ON CONFLICT (file_key) DO NOTHING', [f.slice(0, -4), data]);
    }
    for (const p of plan) await dst.query(`ALTER TABLE ${q(p.table)} ENABLE TRIGGER USER`);

    // Check before committing: every copied table must hold what the source held.
    let bad = 0;
    console.log('\nChecking:');
    for (const p of plan) {
      if (!p.count) continue;
      const got = Number((await dst.query(`SELECT count(*) AS n FROM ${q(p.table)}${p.where}`)).rows[0].n);
      const ok = got === p.count;
      if (!ok) bad++;
      console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${p.table.padEnd(24)} source ${p.count}  target ${got}`);
    }
    const gotFiles = Number((await dst.query('SELECT count(*) AS n FROM stored_files')).rows[0].n);
    const okFiles = gotFiles >= files.length;
    if (!okFiles) bad++;
    console.log(`  ${okFiles ? 'OK  ' : 'FAIL'} ${'document files'.padEnd(24)} source ${files.length}  target ${gotFiles}`);
    if (bad) throw new Error(`${bad} table(s) do not match, so nothing was changed.`);
    await dst.query('COMMIT');
    console.log('\nDone. Make sure MEDITRACK_MASTER_KEY on the hosted service is your local key, then sign in with a copied account to check.');
  } catch (err) {
    await dst.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await src.end().catch(() => {});
    await dst.end().catch(() => {});
  }
})().catch((e) => { console.error(`\nStopped: ${e.message}`); process.exitCode = 1; });
