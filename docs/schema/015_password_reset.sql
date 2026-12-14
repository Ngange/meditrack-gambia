-- Password reset by emailed code (patients and doctors). Safe to run more than once.

-- Login tokens issued before this moment stop working, so a reset signs out every other session.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS password_resets (
    user_id       UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    code_hash     TEXT NOT NULL,              -- HMAC of the 6-digit code, never the code itself
    expires_at    TIMESTAMPTZ NOT NULL,
    attempts      INTEGER NOT NULL DEFAULT 0,
    last_sent_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
