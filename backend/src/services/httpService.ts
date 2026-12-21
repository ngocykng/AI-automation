import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { BlockList, isIP } from "node:net";
import { request as httpsRequest } from "node:https";

export interface HttpNodeConfig {
    url?: string;
    method?: string;
    headers?: Record<string, string> | string;
    body?: string;
}

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]);
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_TEXT_LENGTH = 15_000;
const DEFAULT_USER_AGENT = "Mozilla/5.0 (compatible; AIAutomationBot/1.0)";
const MAX_REDIRECTS = 5;
const SENSITIVE_REDIRECT_HEADERS = new Set([
    "authorization",
    "cookie",
    "cookie2",
    "proxy-authorization",
]);

const blockedIpv4Addresses = new BlockList();
const blockedIpv4Subnets: Array<[string, number]> = [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 4],
    ["240.0.0.0", 4],
];
for (const [address, prefix] of blockedIpv4Subnets) {
    blockedIpv4Addresses.addSubnet(address, prefix, "ipv4");
}

const blockedIpv6Addresses = new BlockList();
const blockedIpv6Subnets: Array<[string, number]> = [
    ["::", 96],
    ["::ffff:0:0", 96],
    ["64:ff9b::", 96],
    ["64:ff9b:1::", 48],
    ["100::", 64],
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
    ["fc00::", 7],
    ["fe80::", 10],
    ["fec0::", 10],
    ["ff00::", 8],
];
for (const [address, prefix] of blockedIpv6Subnets) {
    blockedIpv6Addresses.addSubnet(address, prefix, "ipv6");
}

// Tách BlockList theo họ IP để dải IPv4-mapped IPv6 không ảnh hưởng
// nhầm đến kết quả kiểm tra các địa chỉ IPv4 thông thường.
export function isBlockedAddress(address: string, family: 4 | 6): boolean {
    return family === 4
        ? blockedIpv4Addresses.check(address, "ipv4")
        : blockedIpv6Addresses.check(address, "ipv6");
}

function formatInput(input: unknown): string {
    if (input === null || input === undefined) {
        return "";
    }
    if (typeof input === "string") {
        return input;
    }
    return JSON.stringify(input);
}

function resolveUrl(input: unknown, config?: HttpNodeConfig): string {
    const rawFromConfig = typeof config?.url === "string" ? config.url.trim() : "";
    const rawFromInput =
        typeof input === "string" && /^https?:\/\//i.test(input.trim())
            ? input.trim()
            : "";

    const template = rawFromConfig || rawFromInput;
    if (!template) {
        throw new Error("HTTP node requires a URL in config.url.");
    }

    const resolved = template.replaceAll("{{input}}", encodeURIComponent(formatInput(input)));

    let parsed: URL;
    try {
        parsed = new URL(resolved);
    } catch {
        throw new Error(`Invalid URL: ${resolved}`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
    }

    return parsed.toString();
}

async function resolvePublicAddress(url: URL) {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const family = isIP(hostname);
    const addresses = family
        ? [{ address: hostname, family }]
        : await dnsLookup(hostname, { all: true, verbatim: true });

    if (addresses.length === 0) {
        throw new Error("HTTP node URL hostname did not resolve to an IP address.");
    }

    for (const address of addresses) {
        const family = isIP(address.address);
        if (family !== 4 && family !== 6) {
            throw new Error("HTTP node hostname resolved to an invalid IP address.");
        }
        if (isBlockedAddress(address.address, family)) {
            throw new Error("HTTP node cannot connect to private or reserved IP addresses.");
        }
    }

    const selectedAddress = addresses[0];
    if (!selectedAddress) {
        throw new Error("HTTP node URL hostname did not resolve to an IP address.");
    }
    return selectedAddress;
}

function isRedirectStatus(status: number): boolean {
    return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

function removeHeaders(headers: Record<string, string>, names: Set<string>) {
    for (const key of Object.keys(headers)) {
        if (names.has(key.toLowerCase())) {
            delete headers[key];
        }
    }
}

async function requestWithRedirectValidation(
    initialUrl: string,
    method: string,
    initialHeaders: Record<string, string>,
    initialBody: string | undefined,
    signal: AbortSignal
): Promise<IncomingMessage> {
    let url = new URL(initialUrl);
    let currentMethod = method;
    let body = initialBody;
    let headers = { ...initialHeaders };

    for (let redirectCount = 0; ; redirectCount += 1) {
        const address = await resolvePublicAddress(url);
        const request = url.protocol === "https:" ? httpsRequest : httpRequest;
        const response = await new Promise<IncomingMessage>((resolve, reject) => {
            const outgoingRequest = request(
                url,
                {
                    method: currentMethod,
                    headers,
                    signal,
                    lookup: (_hostname, options, callback) => {
                        if (options.all) {
                            callback(null, [address]);
                        } else {
                            callback(null, address.address, address.family);
                        }
                    },
                },
                resolve
            );
            outgoingRequest.once("error", reject);
            if (body !== undefined) {
                outgoingRequest.write(body);
            }
            outgoingRequest.end();
        });

        const status = response.statusCode || 0;
        const location = response.headers.location;
        if (!isRedirectStatus(status) || typeof location !== "string") {
            return response;
        }
        if (redirectCount >= MAX_REDIRECTS) {
            response.resume();
            throw new Error("HTTP node exceeded the maximum number of redirects.");
        }

        let nextUrl: URL;
        try {
            nextUrl = new URL(location, url);
        } catch {
            response.resume();
            throw new Error("HTTP node received an invalid redirect URL.");
        }
        if (nextUrl.protocol !== "http:" && nextUrl.protocol !== "https:") {
            response.resume();
            throw new Error(`Unsupported URL protocol: ${nextUrl.protocol}`);
        }

        await new Promise<void>((resolve, reject) => {
            response.once("end", resolve);
            response.once("error", reject);
            response.resume();
        });

        if (nextUrl.origin !== url.origin) {
            removeHeaders(headers, SENSITIVE_REDIRECT_HEADERS);
        }

        if (
            (status === 303 && currentMethod !== "GET" && currentMethod !== "HEAD") ||
            ((status === 301 || status === 302) && currentMethod === "POST")
        ) {
            currentMethod = "GET";
            body = undefined;
            removeHeaders(headers, new Set(["content-length", "content-type", "transfer-encoding"]));
        }

        url = nextUrl;
    }
}

function parseHeaders(rawHeaders: HttpNodeConfig["headers"]): Record<string, string> {
    if (!rawHeaders) {
        return {};
    }

    if (typeof rawHeaders === "string") {
        const trimmed = rawHeaders.trim();
        if (!trimmed) return {};
        let parsed: unknown;
        try {
            parsed = JSON.parse(trimmed);
        } catch {
            throw new Error("HTTP node headers must be valid JSON.");
        }
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("HTTP node headers must be a JSON object.");
        }
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
            out[k] = String(v);
        }
        return out;
    }

    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawHeaders)) {
        out[k] = String(v);
    }
    return out;
}

function stripHtmlToText(html: string): string {
    return html
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Fetch data from an external HTTP/HTTPS endpoint and return parsed JSON or text
 * so downstream nodes (e.g. AI, Email) can consume it directly.
 */
export async function executeHttpRequest(
    input: unknown,
    config?: HttpNodeConfig
): Promise<unknown> {
    const url = resolveUrl(input, config);
    const method = (config?.method || "GET").toUpperCase().trim();
    if (!ALLOWED_METHODS.has(method)) {
        throw new Error(`Unsupported HTTP method: ${method}`);
    }

    const headers = parseHeaders(config?.headers);
    const hasUserAgent = Object.keys(headers).some(
        (k) => k.toLowerCase() === "user-agent"
    );
    if (!hasUserAgent) {
        headers["User-Agent"] = DEFAULT_USER_AGENT;
    }
    if (!Object.keys(headers).some((k) => k.toLowerCase() === "accept-encoding")) {
        headers["Accept-Encoding"] = "identity";
    }

    let body: string | undefined;
    if (method !== "GET" && method !== "HEAD") {
        const rawBody = typeof config?.body === "string" ? config.body : "";
        const bodyText = rawBody.trim()
            ? rawBody.replaceAll("{{input}}", formatInput(input))
            : formatInput(input);

        if (bodyText) {
            body = bodyText;
            const hasContentType = Object.keys(headers).some(
                (k) => k.toLowerCase() === "content-type"
            );
            if (!hasContentType && (bodyText.startsWith("{") || bodyText.startsWith("["))) {
                headers["Content-Type"] = "application/json";
            }
        }
    }

    const response = await requestWithRedirectValidation(
        url,
        method,
        headers,
        body,
        AbortSignal.timeout(DEFAULT_TIMEOUT_MS)
    );
    const contentType = response.headers["content-type"] || "";
    const text = await new Promise<string>((resolve, reject) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer | string) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        response.once("error", reject);
        response.once("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    });

    const status = response.statusCode || 0;
    if (status < 200 || status >= 300) {
        const preview = text.slice(0, 300);
        throw new Error(
            `HTTP ${status} ${response.statusMessage || ""}${preview ? `: ${preview}` : ""}`
        );
    }

    if (contentType.includes("application/json")) {
        try {
            return JSON.parse(text);
        } catch {
            return text.slice(0, MAX_TEXT_LENGTH);
        }
    }

    const cleaned =
        contentType.includes("text/html") || /^\s*<!doctype\s+html|<html[\s>]/i.test(text)
            ? stripHtmlToText(text)
            : text.trim();

    if (cleaned.length > MAX_TEXT_LENGTH) {
        return cleaned.slice(0, MAX_TEXT_LENGTH) + "\n...[truncated]";
    }

    return cleaned;
}
