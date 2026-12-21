import { type NextFunction, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { getRuntimeEnv } from "../runtime/runtimeEnv.js";

export const authMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const header = req.headers.authorization;
    const token = header?.split(" ")[1];

    if (!token) {
        return res.status(401).json({ error: "No token" });
    }

    const jwtSecret = getRuntimeEnv().JWT_SECRET;
    if (!jwtSecret) {
        return res.status(500).json({ error: "JWT_SECRET is not configured" });
    }

    try {
        const decoded = jwt.verify(
            token,
            jwtSecret,
            { algorithms: ["HS256"] }
        );
        (req as any).user = decoded;
        next();
    } catch {
        return res.status(401).json({ error: "Invalid token" });
    }
};

