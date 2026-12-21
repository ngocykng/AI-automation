import assert from "node:assert/strict";
import test from "node:test";
import { parseGmailMessage } from "./gmailMessageParser.js";

test("parses selected headers and nested plain-text message bodies", () => {
    const message = {
        id: "message-1",
        snippet: "A short preview",
        payload: {
            headers: [
                { name: "From", value: "sender@example.com" },
                { name: "To", value: "receiver@example.com" },
                { name: "Subject", value: "Workflow update" },
            ],
            mimeType: "multipart/alternative",
            parts: [
                {
                    mimeType: "text/html",
                    body: { data: Buffer.from("<p>HTML body</p>").toString("base64url") },
                },
                {
                    mimeType: "text/plain",
                    body: { data: Buffer.from("Plain text body").toString("base64url") },
                },
            ],
        },
    };

    assert.deepEqual(
        parseGmailMessage(message, ["from", "subject", "body"]),
        {
            id: "message-1",
            from: "sender@example.com",
            subject: "Workflow update",
            body: "Plain text body",
        }
    );
});

test("uses internal date and extracts text from HTML-only messages", () => {
    const message = {
        id: "message-2",
        internalDate: "1760000000000",
        payload: {
            mimeType: "text/html",
            body: {
                data: Buffer.from("<p>Hello&nbsp;there</p><script>hidden</script>").toString("base64url"),
            },
        },
    };

    assert.deepEqual(
        parseGmailMessage(message, ["date", "body"]),
        {
            id: "message-2",
            date: new Date(1760000000000).toISOString(),
            body: "Hello there",
        }
    );
});
