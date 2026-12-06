const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');
const pool = require('../config/db');

// Where document bytes live. Everything above this file only calls save / read / remove with an
// opaque key, so moving to S3 or another object store later means rewriting just this file.
// Two homes, chosen by STORAGE_DRIVER: 'disk' keeps files in env.uploadDir, outside the web root; 'db' keeps them in the
// stored_files table, for hosts whose disk is wiped on every restart.
// The caller encrypts before save() and decrypts after read(): this layer never sees plaintext.

const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Keys are always generated here, but they also come back from the database,
// so they are checked before touching the filesystem (no path tricks).
function pathFor(key) {
  if (!KEY_PATTERN.test(key)) throw new Error('Invalid storage key.');
  return path.join(env.uploadDir, `${key}.bin`);
}

async function save(buffer) {
  if (env.storageDriver === 'db') {
    const key = crypto.randomUUID();
    await pool.query('INSERT INTO stored_files (file_key, data) VALUES ($1, $2)', [key, buffer]);
    return key;
  }
  await fs.mkdir(env.uploadDir, { recursive: true });
  const key = crypto.randomUUID();
  await fs.writeFile(pathFor(key), buffer, { flag: 'wx', mode: 0o600 });
  return key;
}

async function read(key) {
  if (env.storageDriver === 'db') {
    if (!KEY_PATTERN.test(key)) throw new Error('Invalid storage key.');
    const { rows } = await pool.query('SELECT data FROM stored_files WHERE file_key = $1', [key]);
    if (!rows[0]) throw new Error('Stored file not found.');
    return rows[0].data;
  }
  return fs.readFile(pathFor(key));
}

// Removing a file that is already gone is not an error.
async function remove(key) {
  if (env.storageDriver === 'db') {
    if (!KEY_PATTERN.test(key)) throw new Error('Invalid storage key.');
    await pool.query('DELETE FROM stored_files WHERE file_key = $1', [key]);
    return;
  }
  await fs.rm(pathFor(key), { force: true });
}

// Used when an account is deleted: with the database store the files go in the same transaction as the account,
// so either everything is erased or nothing is. With the disk store the caller removes the files after the commit.
async function removeInTransaction(client, keys) {
  if (env.storageDriver !== 'db' || keys.length === 0) return false;
  await client.query('DELETE FROM stored_files WHERE file_key = ANY($1::uuid[])', [keys]);
  return true;
}

module.exports = { save, read, remove, removeInTransaction };
