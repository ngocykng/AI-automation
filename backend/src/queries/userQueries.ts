import pool from "../database/connection.js";

let ensureUserRoleSchemaPromise: Promise<void> | null = null;

export async function ensureUserRoleSchema() {
    if (!ensureUserRoleSchemaPromise) {
        ensureUserRoleSchemaPromise = pool
            .query(`
                DO $$
                BEGIN
                    ALTER TABLE users
                        ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conrelid = 'users'::regclass
                          AND conname = 'users_role_check'
                    ) THEN
                        ALTER TABLE users
                            ADD CONSTRAINT users_role_check
                            CHECK (role IN ('admin', 'user'));
                    END IF;
                END
                $$;
            `)
            .then(() => undefined)
            .catch((error) => {
                ensureUserRoleSchemaPromise = null;
                throw error;
            });
    }

    await ensureUserRoleSchemaPromise;
}

export const findUserByEmailQuery = async (email: string) => {
    await ensureUserRoleSchema();
    const result = await pool.query(
        `SELECT id, email, password, role
           FROM users
          WHERE email = $1`,
        [email]
    );
    return result.rows[0] ?? null;
};

export const createUserQuery = async (email: string, hash: string) => {
    await ensureUserRoleSchema();
    const result = await pool.query(
        `INSERT INTO users (email, password)
         VALUES ($1, $2)
         RETURNING id, email, role`,
        [email, hash]
    );
    return result.rows[0];
};
