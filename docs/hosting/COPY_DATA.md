# Copying your local data to the hosted site

This copies the accounts, records and documents from your local database into the hosted one. Your local data is only read, never changed.

## What happens

- The hosted site's patient and doctor data is erased first, then replaced with your local data. Your hosted admin account is kept.
- Your local admin accounts are not copied (their test passwords should not become real logins). Whatever they did is credited to your hosted admin.
- Copied accounts count as email-verified, so those people can sign in with their usual password straight away.
- Timestamps are kept exactly. Documents move from your local folder into the hosted database.
- It all happens in one step. If anything fails or a count does not match, nothing is changed.

## 1. Use your local master key on the hosted site

Your local records are encrypted with the key in `C:\mt\backend\.env` (`MEDITRACK_MASTER_KEY`). The hosted site must use the same one, or it cannot read what you copy.

1. Open `C:\mt\backend\.env` and copy the value after `MEDITRACK_MASTER_KEY=`.
2. In Render: your service, then **Environment**, then set `MEDITRACK_MASTER_KEY` to that value and save. Render redeploys.
3. Save that key in your password manager and a second place. It is now the key that protects everything.

## 2. Back up the hosted database first

Use `docs/hosting/backup.sh` (step 11 of HOSTING.md) with the hosted database's External Database URL. Keep the file until you are happy with the result.

## 3. Get the hosted database's External Database URL

Render dashboard, your database, **Connections**, **External Database URL**. (It is different from the Internal one.)

## 4. Run the copy

In Git Bash, from `C:\mt\backend`. The hosted address goes in single quotes:

    npm install
    TARGET_DATABASE_URL='paste-the-external-url-here' npm run copy-data

This only shows what would happen. Read it. Then run the same command with `-- --yes` added at the end:

    TARGET_DATABASE_URL='paste-the-external-url-here' npm run copy-data -- --yes

The source is your local database from `backend\.env` (`DATABASE_URL`), and uploaded documents are read from `backend\storage` (or your `UPLOAD_DIR`). To use other places, set `SOURCE_DATABASE_URL` and `SOURCE_UPLOAD_DIR`.

The end of the output lists every table with its source and target counts. Every line should say OK.

## 5. Check

Open the hosted site and sign in as one of your copied patients, open a document, and sign in as a copied doctor. If a record shows an error instead of text, the master key from step 1 does not match.

## Notes

- Your local database must be up to date with the latest migrations (013 or 014 both work).
- Run it as many times as you like: each run replaces the hosted patient and doctor data with a fresh copy of your local data. Do not run it after real people have started using the hosted site, or you will erase their data.
