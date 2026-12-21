import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (!adminPassword) {
    throw new Error(
        "Set ADMIN_BOOTSTRAP_PASSWORD in the environment before running the admin seed."
    );
}

const { default: pool } = await import("../database/connection.js");
const { ensureUserRoleSchema } = await import("../queries/userQueries.js");

const adminEmail = "admin@gmail.com";

try {
    await ensureUserRoleSchema();

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const inserted = await pool.query(
        `INSERT INTO users (email, password, role)
         VALUES ($1, $2, 'admin')
         ON CONFLICT (email) DO NOTHING
         RETURNING id, email, role`,
        [adminEmail, passwordHash]
    );

    if (inserted.rows[0]) {
        console.log(`Created admin account: ${adminEmail}`);
    } else {
        const existing = await pool.query(
            `SELECT role
               FROM users
              WHERE email = $1`,
            [adminEmail]
        );

        if (existing.rows[0]?.role !== "admin") {
            throw new Error(
                `${adminEmail} already exists without the admin role; review the account before promoting it.`
            );
        }

        console.log(`Admin account already exists; no changes made: ${adminEmail}`);
    }
} finally {
    await pool.end();
}
