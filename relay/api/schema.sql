CREATE TABLE IF NOT EXISTS relay_keys (
    owner TEXT PRIMARY KEY,
    fingerprint TEXT NOT NULL UNIQUE,
    expires BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS relay_reviews (
    owner TEXT NOT NULL,
    id TEXT NOT NULL,
    task TEXT NOT NULL,
    choice TEXT NOT NULL CHECK (choice IN ('Supported','Incorrect','Not enough evidence')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (owner, id)
);
CREATE INDEX IF NOT EXISTS relay_activity ON relay_reviews (owner, created_at);
