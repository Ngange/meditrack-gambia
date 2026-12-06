-- Email verification codes, and a table that can hold uploaded document files (for hosts without a persistent disk).
-- Safe to run more than once.

-- Existing accounts count as verified (the default fills them with today's date). New registrations set NULL
-- until the person enters the code we email them.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ DEFAULT now();

CREATE TABLE IF NOT EXISTS email_verifications (
    user_id       UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    code_hash     TEXT NOT NULL,              -- HMAC of the 6-digit code, never the code itself
    expires_at    TIMESTAMPTZ NOT NULL,
    attempts      INTEGER NOT NULL DEFAULT 0,
    last_sent_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE login_events DROP CONSTRAINT IF EXISTS login_events_reason_check;
ALTER TABLE login_events ADD CONSTRAINT login_events_reason_check
    CHECK (reason IN ('ok', 'bad_password', 'unknown_email', 'suspended', 'unverified'));

-- Encrypted document files. The bytes are already encrypted by the application before they get here.
CREATE TABLE IF NOT EXISTS stored_files (
    file_key    UUID PRIMARY KEY,
    data        BYTEA NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
