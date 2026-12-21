import { google } from "googleapis";

import {
    getGmailTokensByUserQuery,
    upsertGmailTokensQuery,
} from "../queries/gmailTokenQueries.js";
import { getRuntimeEnv, isWorkerRuntime } from "../runtime/runtimeEnv.js";
import {
    GMAIL_READ_FIELDS,
    parseGmailMessage,
    type GmailReadField,
} from "./gmailMessageParser.js";

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export interface EmailNodeConfig {
    operation?: "send" | "read";
    to?: string;
    subject?: string;
    body?: string;
    text?: string;
    query?: string;
    maxResults?: number;
    outputFields?: GmailReadField[];
}

/**
 * Load the Google OAuth client JSON from a Worker secret or local environment.
 */
export async function createGmailOAuthClient() {
    const runtimeEnv = getRuntimeEnv();
    let credentialsJson = runtimeEnv.GMAIL_OAUTH_CLIENT_JSON;
    if (
        (typeof credentialsJson !== "string" || !credentialsJson.trim()) &&
        typeof runtimeEnv.GMAIL_CREDENTIALS_PATH === "string"
    ) {
        const { readFile } = await import("node:fs/promises");
        const { resolve } = await import("node:path");
        credentialsJson = await readFile(
            resolve(process.cwd(), runtimeEnv.GMAIL_CREDENTIALS_PATH),
            "utf8"
        );
    }
    if (
        (typeof credentialsJson !== "string" || !credentialsJson.trim()) &&
        !isWorkerRuntime()
    ) {
        const { readdir, readFile } = await import("node:fs/promises");
        const { resolve } = await import("node:path");
        const candidates = (await readdir(process.cwd()))
            .filter((name) => /^client_secret.*\.json$/i.test(name));
        if (candidates.length === 1 && candidates[0]) {
            credentialsJson = await readFile(
                resolve(process.cwd(), candidates[0]),
                "utf8"
            );
        } else {
            throw new Error(
                candidates.length === 0
                    ? "No OAuth client JSON configured. Set GMAIL_OAUTH_CLIENT_JSON."
                    : "Multiple OAuth client files found. Set GMAIL_CREDENTIALS_PATH."
            );
        }
    }
    if (typeof credentialsJson !== "string" || !credentialsJson.trim()) {
        throw new Error(
            "Set GMAIL_OAUTH_CLIENT_JSON to the OAuth client JSON secret."
        );
    }
    const credentials = JSON.parse(credentialsJson);
    // Accept both the web-server OAuth format and the Desktop app format.
    const clientConfig = credentials.web ?? credentials.installed;

    if (!clientConfig?.client_id || !clientConfig?.client_secret) {
        throw new Error(
            "credentials.json must contain a Google OAuth Web application or Desktop app client."
        );
    }

    // Web clients use their registered route. Desktop clients use a loopback
    // redirect and are received by the root handler in app.ts.
    const redirectUri = runtimeEnv.GMAIL_REDIRECT_URI ??
        (credentials.web
            ? clientConfig.redirect_uris?.[0]
            : `http://localhost:${runtimeEnv.PORT || 3000}`);
    if (!redirectUri) {
        throw new Error("Set GMAIL_REDIRECT_URI to the registered Google OAuth callback URL.");
    }

    return new google.auth.OAuth2(
        clientConfig.client_id,
        clientConfig.client_secret,
        redirectUri
    );
}

/** Persist OAuth tokens in PostgreSQL for a specific user. */
export async function saveGmailTokens(
    userId: string,
    tokens: Record<string, unknown>
) {
    await upsertGmailTokensQuery(userId, tokens);
}

/** Check whether a user has stored Gmail OAuth tokens. */
export async function hasGmailConnection(userId: string): Promise<boolean> {
    const tokens = await getGmailTokensByUserQuery(userId);
    return tokens !== null;
}

async function getAuthorizedGmailClient(userId: string) {
    const storedTokens = await getGmailTokensByUserQuery(userId);
    if (!storedTokens) {
        throw new Error(
            "Gmail is not connected for your account. Click 'Connect Gmail' first."
        );
    }

    const oauth2Client = await createGmailOAuthClient();
    oauth2Client.setCredentials(storedTokens);

    // Persist refreshed access tokens while preserving the existing refresh_token.
    oauth2Client.on("tokens", (newTokens) => {
        const merged = { ...storedTokens, ...newTokens };
        void saveGmailTokens(userId, merged).catch((err) => {
            console.error("Failed to persist refreshed Gmail tokens:", err);
        });
    });

    return google.gmail({ version: "v1", auth: oauth2Client });
}

function sanitizeHeaderValue(value: string): string {
    return value.replace(/[\r\n]+/g, " ").trim();
}

function formatInputAsText(input: unknown): string {
    if (input === null || input === undefined) {
        return "";
    }
    if (typeof input === "string") {
        return input;
    }
    return JSON.stringify(input, null, 2);
}

function resolveRecipients(rawTo: unknown): string {
    if (typeof rawTo !== "string" || !rawTo.trim()) {
        throw new Error("Email node requires a recipient in config.to.");
    }

    const recipients = rawTo
        .split(",")
        .map((addr) => sanitizeHeaderValue(addr))
        .filter(Boolean);

    if (recipients.length === 0 || recipients.some((addr) => !EMAIL_RE.test(addr))) {
        throw new Error(`Invalid recipient email address: ${rawTo}`);
    }

    return recipients.join(", ");
}

function encodeUtf8Subject(subject: string): string {
    const clean = sanitizeHeaderValue(subject);
    return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

function buildRawEmailMessage(to: string, subject: string, body: string): string {
    const lines = [
        `To: ${to}`,
        `Subject: ${encodeUtf8Subject(subject)}`,
        "MIME-Version: 1.0",
        'Content-Type: text/plain; charset="UTF-8"',
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(body, "utf8").toString("base64"),
    ];

    return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
}

/**
 * Send an email via Gmail API using `config` (`to`, `subject`, `body`/`text`)
 * and optional upstream `input` (supports `{{input}}` template placeholder).
 */
export async function sendGmailEmail(
    input: unknown,
    config?: EmailNodeConfig,
    userId?: string
) {
    if (!userId) {
        throw new Error("Email node requires an authenticated userId.");
    }

    const inputObj =
        input && typeof input === "object" && !Array.isArray(input)
            ? (input as Record<string, unknown>)
            : undefined;

    const to = resolveRecipients(config?.to ?? inputObj?.to);
    const subjectRaw =
        config?.subject ??
        (typeof inputObj?.subject === "string" ? inputObj.subject : undefined) ??
        "Workflow Notification";
    const subject = sanitizeHeaderValue(subjectRaw) || "Workflow Notification";

    const template = config?.body ?? config?.text;
    const inputText = formatInputAsText(input);
    const body =
        typeof template === "string" && template.trim().length > 0
            ? template.replaceAll("{{input}}", inputText)
            : inputText;

    if (!body.trim()) {
        throw new Error("Email node requires body content or input from a previous node.");
    }

    const gmail = await getAuthorizedGmailClient(userId);
    const raw = buildRawEmailMessage(to, subject, body);
    const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw },
    });

    return {
        status: "sent",
        to,
        subject,
        messageId: response.data.id ?? null,
        threadId: response.data.threadId ?? null,
    };
}

const DEFAULT_GMAIL_READ_FIELDS: GmailReadField[] = [
    "from",
    "to",
    "subject",
    "date",
    "snippet",
    "body",
];
const MAX_GMAIL_READ_RESULTS = 50;

export async function readGmailEmails(
    _input: unknown,
    config?: EmailNodeConfig,
    userId?: string
) {
    if (!userId) {
        throw new Error("Email node requires an authenticated userId.");
    }

    const query = config?.query?.trim() || "in:inbox";
    const maxResults = config?.maxResults ?? 10;
    if (
        !Number.isInteger(maxResults) ||
        maxResults < 1 ||
        maxResults > MAX_GMAIL_READ_RESULTS
    ) {
        throw new Error(`Email read limit must be between 1 and ${MAX_GMAIL_READ_RESULTS}.`);
    }

    const outputFields = config?.outputFields ?? DEFAULT_GMAIL_READ_FIELDS;
    if (
        outputFields.length === 0 ||
        outputFields.some((field) => !GMAIL_READ_FIELDS.includes(field))
    ) {
        throw new Error("Select at least one valid email output field.");
    }

    const gmail = await getAuthorizedGmailClient(userId);
    const listResponse = await gmail.users.messages.list({
        userId: "me",
        q: query,
        maxResults,
    });
    const messageIds = (listResponse.data.messages ?? [])
        .map((message) => message.id)
        .filter((id): id is string => Boolean(id));
    const messages = await Promise.all(
        messageIds.map(async (id) => {
            const response = await gmail.users.messages.get({
                userId: "me",
                id,
                format: "full",
            });
            return parseGmailMessage(response.data, outputFields);
        })
    );

    return {
        status: "read",
        query,
        count: messages.length,
        messages,
    };
}
