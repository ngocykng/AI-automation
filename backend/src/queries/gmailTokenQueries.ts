import pool from "../database/connection.js";

let ensureTablePromise: Promise<void> | null = null;

async function ensureGmailTokensTable() {
    if (!ensureTablePromise) {
        ensureTablePromise = pool
            .query(
                `CREATE TABLE IF NOT EXISTS user_gmail_tokens (
                    user_id TEXT PRIMARY KEY,
                    tokens JSONB NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )`
            )
            .then(() => undefined)
            .catch((err) => {
                ensureTablePromise = null;
                throw err;
            });
    }
    await ensureTablePromise;
}

let ensureGmailOAuthStatesTablePromise: Promise<void> | null = null;

async function ensureGmailOAuthStatesTable() {
    if (!ensureGmailOAuthStatesTablePromise) {
        ensureGmailOAuthStatesTablePromise = pool
            .query(
                `CREATE TABLE IF NOT EXISTS gmail_oauth_states (
                    state TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    expires_at TIMESTAMPTZ NOT NULL
                )`
            )
            .then(() => undefined)
            .catch((error) => {
                ensureGmailOAuthStatesTablePromise = null;
                throw error;
            });
    }
    await ensureGmailOAuthStatesTablePromise;
}

export async function createGmailOAuthStateQuery(
    state: string,
    userId: string
): Promise<void> {
    await ensureGmailOAuthStatesTable();
    await pool.query(
        `DELETE FROM gmail_oauth_states WHERE expires_at <= NOW()`
    );
    await pool.query(
        `INSERT INTO gmail_oauth_states (state, user_id, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
        [state, userId]
    );
}

export async function consumeGmailOAuthStateQuery(
    state: string
): Promise<string | null> {
    await ensureGmailOAuthStatesTable();
    const result = await pool.query<{ user_id: string }>(
        `DELETE FROM gmail_oauth_states
          WHERE state = $1 AND expires_at > NOW()
          RETURNING user_id`,
        [state]
    );
    return result.rows[0]?.user_id ?? null;
}

export async function getGmailTokensByUserQuery(
    userId: string
): Promise<Record<string, unknown> | null> {
    await ensureGmailTokensTable();
    const result = await pool.query(
        `SELECT tokens
           FROM user_gmail_tokens
          WHERE user_id = $1`,
        [userId]
    );
    return (result.rows[0]?.tokens as Record<string, unknown> | undefined) ?? null;
}

export async function upsertGmailTokensQuery(
    userId: string,
    tokens: Record<string, unknown>
): Promise<void> {
    await ensureGmailTokensTable();
    await pool.query(
        `INSERT INTO user_gmail_tokens (user_id, tokens, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id)
         DO UPDATE SET tokens = EXCLUDED.tokens, updated_at = NOW()`,
        [userId, JSON.stringify(tokens)]
    );
}
