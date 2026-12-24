import { Router, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";

import {
    login,
    register,
} from "../controllers/userController.js";
import {
    consumeGmailOAuthStateQuery,
    createGmailOAuthStateQuery,
} from "../queries/gmailTokenQueries.js";
import { authMiddleware } from "../middleware/auth.js";
import {
    createGmailOAuthClient,
    hasGmailConnection,
    saveGmailTokens,
} from "../services/gmailService.js";

const router = Router();

const GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.modify"];

function getAuthenticatedUserId(req: Request): string | null {
    const rawUserId = (req as Request & { user?: { userId?: unknown } }).user?.userId;
    return rawUserId !== undefined && rawUserId !== null ? String(rawUserId) : null;
}

// Generate Gmail OAuth consent URL bound to the authenticated user.
router.get("/gmail/url", authMiddleware, async (req, res) => {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    try {
        const oauth2Client = await createGmailOAuthClient();
        const state = randomBytes(24).toString("hex");
        await createGmailOAuthStateQuery(state, userId);

        const url = oauth2Client.generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            scope: GMAIL_SCOPES,
            state,
        });

        res.json({ url });
    } catch (error) {
        console.error("Failed to create Gmail authorization URL:", error);
        res.status(500).json({
            message: error instanceof Error
                ? error.message
                : "Could not start Gmail authorization. Check OAuth configuration.",
        });
    }
});

router.get("/gmail/status", authMiddleware, async (req, res) => {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    try {
        const connected = await hasGmailConnection(userId);
        res.json({ connected });
    } catch (error) {
        console.error("Failed to check Gmail status:", error);
        res.status(500).json({ message: "Could not check Gmail connection status." });
    }
});

// Google redirects here after the user grants access. Save the refresh token
// in PostgreSQL scoped to the userId associated with the OAuth state.
async function handleGmailOAuthCallback(req: Request, res: Response) {
    const state = typeof req.query.state === "string" ? req.query.state : "";
    if (!state) {
        return res.status(400).send("Invalid or expired Gmail OAuth state. Start authorization again.");
    }

    let userId: string | null;
    try {
        userId = await consumeGmailOAuthStateQuery(state);
    } catch (error) {
        console.error("Could not verify Gmail OAuth state:", error);
        return res.status(500).send("Could not verify Gmail authorization. Please try again.");
    }
    if (!userId) {
        return res.status(400).send("Invalid or expired Gmail OAuth state. Start authorization again.");
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code) {
        return res.status(400).send("Google did not return an authorization code.");
    }

    try {
        const oauth2Client = await createGmailOAuthClient();
        const { tokens } = await oauth2Client.getToken(code);
        await saveGmailTokens(userId, tokens as Record<string, unknown>);
        res.send("Gmail authorization succeeded. You can close this page.");
    } catch (error) {
        console.error("Gmail OAuth callback failed:", error);
        res.status(500).send("Could not save Gmail authorization. Check the backend logs.");
    }
}

router.get("/gmail/callback", handleGmailOAuthCallback);
export const gmailOAuthCallback = handleGmailOAuthCallback;

router.post("/login", login);
router.post("/register", register);

export { router as authRouter };
