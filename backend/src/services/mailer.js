const env = require('../config/env');

// Sends one email through Brevo's HTTPS API (hosts like Render's free tier block the usual SMTP ports).
// With no BREVO_API_KEY the message is printed in the console, so local development needs no setup.
// In production a missing key is an error, so a broken setup is noticed rather than silent.
const mailer = {
  async send({ to, subject, text, html }) {
    if (!env.brevoApiKey) {
      if (env.isProduction) throw new Error('Email is not set up: BREVO_API_KEY is missing.');
      console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
      return;
    }
    if (!env.mailFromEmail) throw new Error('Email is not set up: MAIL_FROM_EMAIL is missing.');
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: env.mailFromName, email: env.mailFromEmail },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Brevo answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  },
};

module.exports = mailer;
