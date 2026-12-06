# Putting MediTrack Gambia online (Render + Vercel + Brevo)

What you will end up with: the API and database on **Render**, the web app on **Vercel**, verification-code emails sent by **Brevo**, and the phone app pointed at the hosted API. All on free plans. Allow about an hour for the first time.

Free-plan limits you should know about (checked against Render's docs, December 2026):
- The API **sleeps after 15 minutes without traffic** and takes 30 to 60 seconds to wake. Step 9 keeps it awake.
- The free database **expires 30 days after you create it**, with a 14-day grace period before it is deleted. Step 11 is the routine that saves your data every time.
- Render's free disk is wiped on restart. That is why uploaded documents are kept (encrypted) inside the database instead.
- Free web services cannot use SMTP ports, which is why the emails go through Brevo's web API instead of Gmail's mail server.

---

## 1. Put the code on GitHub

Render and Vercel both deploy from a GitHub repository. In Git Bash, from `C:\mt`:

```
git status
git add -A
git commit -m "Hosting: email verification, database file store, deploy config"
git push origin develop
```

(If the repository is not on GitHub yet, create an empty private repository on github.com, then `git remote add origin <its address>` and push.) Use whichever branch you push to when Render and Vercel ask for a branch.

## 2. Make your secrets

In Git Bash:

```
openssl rand -base64 32
openssl rand -base64 32
```

Run it twice. The first result is your `JWT_SECRET`, the second your `MEDITRACK_MASTER_KEY`.

**Save both in a password manager now.** The master key encrypts every health record and the permanent QR codes. If you lose it, that data cannot be read again, by anyone. Never put either value in the code or in GitHub.

## 3. Brevo (sends the verification codes)

1. Create a free account at brevo.com. Brevo may ask a few questions about what you will send; answer honestly ("account verification emails for my university project").
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender.** Use your Gmail address and the name "MediTrack Gambia". Brevo emails that Gmail address a link; click it. Only a verified sender can send.
3. **SMTP & API → API Keys → Generate a new API key.** Copy it (it is shown once).

Keep two values: the **API key** and the **sender Gmail address**.

Heads-up: mail sent "from a Gmail address" through a service often lands in the **spam folder**. When you test, and when your lecturer or testers register, tell them to check spam. The screen already says so. (A custom domain removes this problem, but costs money.)

## 4. Create the database on Render

1. Create a Render account (render.com), signing in with GitHub is easiest.
2. **New → PostgreSQL.** Name `meditrack-db`, database `meditrack`, region **Frankfurt** (the closest to The Gambia), plan **Free**. Create it.
3. When it shows "Available", open it and copy the **Internal Database URL** (used by the API) and the **External Database URL** (used from your computer for backups). Save the external one in your password manager too.

## 5. Create the API on Render

**New → Web Service**, connect your GitHub repository, then:

- Name: `meditrack-api`, Region: **Frankfurt**, Branch: the one you pushed, Root Directory: leave empty
- Runtime: **Node**
- Build Command: `cd backend && npm install --omit=dev`
- Start Command: `cd backend && npm run migrate && npm start`
- Instance type: **Free**
- Health Check Path (under Advanced): `/health`

(The file `render.yaml` in the repository holds the same settings. You can use **New → Blueprint** instead, but if Render asks for a card for that, do it by hand as above.)

Environment variables (Advanced → Add Environment Variable):

```
NODE_VERSION=22
NODE_ENV=production
TRUST_PROXY=1
STORAGE_DRIVER=db
DATABASE_URL=<the Internal Database URL from step 4>
JWT_SECRET=<from step 2>
MEDITRACK_MASTER_KEY=<from step 2>
BREVO_API_KEY=<from step 3>
MAIL_FROM_EMAIL=<your verified Gmail address>
MAIL_FROM_NAME=MediTrack Gambia
PUBLIC_WEB_URL=https://placeholder.example
CORS_ORIGINS=https://placeholder.example
BOOTSTRAP_ADMIN_EMAIL=<the email you will use as administrator>
BOOTSTRAP_ADMIN_PASSWORD=<a temporary password, 8+ characters>
```

(The two `placeholder` values are fixed in step 7, once you know the web address.)

Click **Create Web Service**. Open the **Logs** tab. You should see `running meditrack_schema.sql`, then `001_...` up to `014_...`, then `Administrator ... created`, then `MediTrack API listening`.

Your API address is shown at the top, like `https://meditrack-api-xxxx.onrender.com`. Open `<that address>/health`. It should answer `{"status":"ok","database":"connected"}` (the first time may take a minute).

## 6. Deploy the web app on Vercel

1. Create a Vercel account (vercel.com) with GitHub. **Add New → Project**, pick the repository.
2. **Root Directory: `web`**. Framework: Vite (detected). Build command and output are the defaults.
3. Environment variable: `VITE_API_URL` = your Render API address from step 5 (no slash at the end).
4. Deploy. You get an address like `https://meditrack-gambia.vercel.app`.

## 7. Tell the API where the web app lives

Back on Render → your service → **Environment**:

- `PUBLIC_WEB_URL` = your Vercel address (share links and QR codes are built from this)
- `CORS_ORIGINS` = your Vercel address

Save. Render restarts the API. Without this, the browser blocks the web app's calls.

## 8. First login and a test

1. Open your Vercel address, log in with the `BOOTSTRAP_ADMIN_EMAIL` and temporary password. You are asked to choose your own password.
2. On Render, **delete** `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` from the environment. They are only for the very first run.
3. Log out and **register a patient with a real Gmail address**. A 6-digit code should arrive within a minute (check spam). Enter it. You are in.
4. If no email arrives, Render → Logs shows why (`Could not send the verification email: ...`). The usual causes are the sender not verified in Brevo or `MAIL_FROM_EMAIL` not matching it.

## 9. Keep the API awake (free)

Sign up at uptimerobot.com. **Add New Monitor**: type HTTP(s), URL `<your API address>/health`, interval 5 minutes. This also keeps the database warm. Render gives 750 free hours a month, and one service running all month uses about 744, so one service fits.

## 10. The phone app

In `C:\mt\mobile\.env` set:

```
EXPO_PUBLIC_API_URL=https://meditrack-api-xxxx.onrender.com
```

Then rebuild as before, from `C:\mt\mobile`:

```
npm install
npx expo prebuild --platform android
npx expo run:android --variant release
```

The address is baked in at build time, so this is the one rebuild. Because the address is `https`, the earlier cleartext problem disappears. A new patient registering on the phone now gets the code screen too.

## 11. The 30-day database routine (important)

Put a reminder in your calendar for **day 25** after creating the database, and again every month.

**Back up** (any time, and always before day 30). In Git Bash from `C:\mt`:

```
./docs/hosting/backup.sh "<External Database URL>"
```

It writes `meditrack-backup-DATE.dump`. Keep it on your computer and a second place (USB or cloud drive). `pg_dump` comes with PostgreSQL/pgAdmin; if the command is not found, add pgAdmin's `bin` folder to your PATH. Its version must be the same as or newer than Render's PostgreSQL.

**Replace the expiring database** (Render allows only one free database at a time):
1. Run the backup above.
2. On Render, delete the old database (or let it expire), then create a new free one as in step 4.
3. Restore into the new, empty database **before** pointing the API at it:
   `./docs/hosting/restore.sh meditrack-backup-DATE.dump "<NEW External Database URL>"`
4. Render → API service → Environment: set `DATABASE_URL` to the **new Internal Database URL**. It redeploys and carries on with all the data. Accounts, records, documents, QR codes and sharing links all survive.

Also keep a copy of the `MEDITRACK_MASTER_KEY` with your backups. A backup without the key cannot be read.

If you ever want to stop doing this, upgrading the database to Render's cheapest paid plan removes the expiry.

## 12. If something goes wrong

- **The web app says it cannot reach the server.** The API may be waking up (wait a minute), or `CORS_ORIGINS` does not match the Vercel address exactly, or `VITE_API_URL` was wrong (change it in Vercel and redeploy).
- **Render deploy fails at start with "Missing required environment variable".** One of `DATABASE_URL`, `JWT_SECRET` or `MEDITRACK_MASTER_KEY` is empty.
- **"MEDITRACK_MASTER_KEY must be a base64-encoded 32-byte key."** Paste the output of `openssl rand -base64 32` exactly.
- **Codes never arrive.** See step 8.4. Check spam. Brevo's free plan allows 300 emails a day.
- **After switching databases, nobody can log in.** The restore did not run before the switch, or you restored into the wrong database.
- **Slow first request on the phone.** The monitor in step 9 prevents it.

When you ask me for help, paste the last 30 lines of the Render log; it nearly always says exactly what is wrong.
