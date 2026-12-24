import express from "express";
// @ts-expect-error cors type declarations are not installed
import cors from "cors";

import { workflowsRouter } from "./routers/workflows.js";
import { nodesRouter } from "./routers/nodes.js";
import { connectionsRouter } from "./routers/connections.js";
import { authRouter, gmailOAuthCallback } from "./routers/auth.js";
import { authMiddleware } from "./middleware/auth.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

// Keep desktop OAuth callback support, but expose a useful root health response
// when someone opens the Worker URL directly in a browser.
app.get("/", (req, res) => {
    if (typeof req.query.state === "string") {
        return gmailOAuthCallback(req, res);
    }
    return res.json({ status: "ok" });
});

// Auth endpoints (public — these issue the JWT).
app.use("/api/auth", authRouter);

// Protected endpoints — authMiddleware runs before any route inside the router.
app.use("/api/workflows", authMiddleware, workflowsRouter);
app.use("/api/nodes", authMiddleware, nodesRouter);
app.use("/api/connections", authMiddleware, connectionsRouter);

export { app };
