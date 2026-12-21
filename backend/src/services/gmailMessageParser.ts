export const GMAIL_READ_FIELDS = [
    "from",
    "to",
    "subject",
    "date",
    "snippet",
    "body",
] as const;

export type GmailReadField = (typeof GMAIL_READ_FIELDS)[number];

interface GmailMessagePart {
    mimeType?: string | null;
    body?: { data?: string | null } | null;
    parts?: GmailMessagePart[] | null;
}

interface GmailMessage {
    id?: string | null;
    snippet?: string | null;
    internalDate?: string | null;
    payload?: {
        headers?: Array<{ name?: string | null; value?: string | null }> | null;
        body?: { data?: string | null } | null;
        mimeType?: string | null;
        parts?: GmailMessagePart[] | null;
    } | null;
}

function decodeBase64Url(value?: string | null): string {
    return value ? Buffer.from(value, "base64url").toString("utf8") : "";
}

function collectBodyParts(part: GmailMessagePart): {
    plainText: string[];
    html: string[];
} {
    const body = decodeBase64Url(part.body?.data);
    const collected = {
        plainText: part.mimeType === "text/plain" && body ? [body] : [],
        html: part.mimeType === "text/html" && body ? [body] : [],
    };

    for (const child of part.parts ?? []) {
        const nested = collectBodyParts(child);
        collected.plainText.push(...nested.plainText);
        collected.html.push(...nested.html);
    }

    return collected;
}

function decodeHtmlText(html: string): string {
    return html
        .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|tr|h[1-6])\s*>/gi, "\n")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'");
}

function readBody(message: GmailMessage): string {
    const payload = message.payload;
    const rootParts: GmailMessagePart[] = [];

    if (payload?.mimeType || payload?.body || payload?.parts) {
        const rootPart: GmailMessagePart = {};
        if (payload.mimeType !== undefined) rootPart.mimeType = payload.mimeType;
        if (payload.body !== undefined) rootPart.body = payload.body;
        if (payload.parts !== undefined) rootPart.parts = payload.parts;
        rootParts.push(rootPart);
    }

    const bodies = rootParts.map(collectBodyParts);
    if (bodies[0]?.plainText.length) {
        return bodies[0].plainText.join("\n").trim();
    }
    return decodeHtmlText(bodies[0]?.html.join("\n") ?? "").trim();
}

export function parseGmailMessage(
    message: GmailMessage,
    outputFields: readonly GmailReadField[]
): Record<string, unknown> {
    const headers = new Map(
        (message.payload?.headers ?? []).map((header) => [
            header.name?.toLowerCase() ?? "",
            header.value ?? "",
        ])
    );
    const result: Record<string, unknown> = {
        id: message.id ?? null,
    };

    for (const field of outputFields) {
        switch (field) {
            case "from":
            case "to":
            case "subject":
                result[field] = headers.get(field) ?? "";
                break;
            case "date": {
                const headerDate = headers.get("date");
                const timestamp = message.internalDate
                    ? new Date(Number(message.internalDate))
                    : null;
                result.date = headerDate || (
                    timestamp && !Number.isNaN(timestamp.getTime())
                        ? timestamp.toISOString()
                        : ""
                );
                break;
            }
            case "snippet":
                result.snippet = message.snippet ?? "";
                break;
            case "body":
                result.body = readBody(message);
                break;
        }
    }

    return result;
}
