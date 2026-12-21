import { type Request, type Response } from "express";

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import {
    createUserQuery,
    findUserByEmailQuery,
} from "../queries/userQueries.js";
import { getRuntimeEnv } from "../runtime/runtimeEnv.js";

// Pre-computed bcrypt hash used only to keep login timing constant for
// non-existent users (anti-enumeration, HIGH-10). Same cost factor as
// the real hash so bcrypt.compare takes the same time in both branches.
const DUMMY_HASH = "$2b$12$9S07qQdMfK33W4tiFiyq4OwOOnO.QLmrrh.9fQ2i3Tgpa6Zm7/Wia";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

export async function register(
    req: Request,
    res: Response
) {
    const { email, password } = req.body;

    if (
        typeof email !== "string" ||
        !EMAIL_RE.test(email.trim())
    ) {
        return res.status(400).json({
            error: "Invalid email"
        });
    }

    if (
        typeof password !== "string" ||
        password.length < MIN_PASSWORD_LENGTH
    ) {
        return res.status(400).json({
            error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
        });
    }

    try {
        const hash = await bcrypt.hash(password, 12);
        const user = await createUserQuery(
            email.toLowerCase().trim(),
            hash
        );
        return res.status(201).json({ user });
    } catch (err: any) {
        // PostgreSQL unique-violation
        if (err && err.code === "23505") {
            return res.status(409).json({
                error: "Email already registered"
            });
        }
        console.error(err);
        return res.status(500).json({
            error: "Internal server error"
        });
    }
}

export async function login(
    req: Request,
    res: Response
) {
    const { email, password } = req.body;

    if (
        typeof email !== "string" ||
        typeof password !== "string"
    ) {
        return res.status(400).json({
            error: "Email and password are required"
        });
    }

    try {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await findUserByEmailQuery(normalizedEmail);

        // Always run bcrypt.compare so the timing is the same whether
        // the user exists or not — prevents email enumeration.
        const hashToCheck = user?.password ?? DUMMY_HASH;
        const isValid = await bcrypt.compare(password, hashToCheck);

        if (!user || !isValid) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }

        const secret = getRuntimeEnv().JWT_SECRET;
        if (!secret) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const token = jwt.sign(
            { userId: user.id, email: user.email, role: user.role },
            secret,
            { expiresIn: "7d", algorithm: "HS256" }
        );

        return res.json({
            token,
            user: { id: user.id, email: user.email, role: user.role }
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({
            error: "Internal server error"
        });
    }
}
