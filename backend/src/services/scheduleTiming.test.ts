import assert from "node:assert/strict";
import test from "node:test";
import { isDueThisMinute } from "./scheduleTiming.js";

test("evaluates a configured timezone against the UTC cron trigger minute", () => {
    const scheduledMinute = Date.parse("2026-12-21T02:00:00.000Z");
    assert.equal(
        isDueThisMinute("0 9 * * *", "Asia/Ho_Chi_Minh", scheduledMinute),
        true
    );
    assert.equal(
        isDueThisMinute("0 9 * * *", "Asia/Ho_Chi_Minh", scheduledMinute + 60_000),
        false
    );
});

test("matches every-minute schedules at the scheduled minute only", () => {
    const scheduledMinute = Date.parse("2026-12-21T02:11:00.000Z");
    assert.equal(isDueThisMinute("* * * * *", "UTC", scheduledMinute), true);
});
