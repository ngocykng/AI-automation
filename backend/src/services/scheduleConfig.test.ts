import assert from "node:assert/strict";
import test from "node:test";
import {
    DEFAULT_SCHEDULE_CONFIG,
    parseScheduleConfig,
    ScheduleConfigError,
} from "./scheduleConfig.js";

test("provides an inactive schedule with the project timezone by default", () => {
    assert.deepEqual(parseScheduleConfig({}), DEFAULT_SCHEDULE_CONFIG);
});

test("accepts a valid active cron schedule", () => {
    assert.deepEqual(
        parseScheduleConfig({
            active: true,
            cronExpression: "0 9 * * *",
            timezone: "Asia/Ho_Chi_Minh",
        }),
        {
            active: true,
            cronExpression: "0 9 * * *",
            timezone: "Asia/Ho_Chi_Minh",
        }
    );
});

test("rejects invalid cron expressions and timezones", () => {
    assert.throws(
        () => parseScheduleConfig({ cronExpression: "not-a-cron" }),
        ScheduleConfigError
    );
    assert.throws(
        () => parseScheduleConfig({ timezone: "Mars/Olympus" }),
        ScheduleConfigError
    );
});
