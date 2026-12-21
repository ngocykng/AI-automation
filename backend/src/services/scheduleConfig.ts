import { CronExpressionParser } from "cron-parser";

export interface ScheduleConfig {
    active: boolean;
    cronExpression: string;
    timezone: string;
}

export class ScheduleConfigError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ScheduleConfigError";
    }
}

export const DEFAULT_SCHEDULE_CONFIG: ScheduleConfig = {
    active: false,
    cronExpression: "0 9 * * *",
    timezone: "Asia/Ho_Chi_Minh",
};

export function parseScheduleConfig(value: unknown): ScheduleConfig {
    const config =
        value && typeof value === "object"
            ? value as Record<string, unknown>
            : {};
    const cronExpression =
        typeof config.cronExpression === "string"
            ? config.cronExpression.trim()
            : DEFAULT_SCHEDULE_CONFIG.cronExpression;
    const timezone =
        typeof config.timezone === "string" && config.timezone.trim()
            ? config.timezone.trim()
            : DEFAULT_SCHEDULE_CONFIG.timezone;

    try {
        new Intl.DateTimeFormat("en-US", { timeZone: timezone });
        CronExpressionParser.parse(cronExpression, { tz: timezone });
    } catch {
        throw new ScheduleConfigError(
            `Invalid cron expression or timezone: "${cronExpression}" (${timezone}).`
        );
    }

    return {
        active: config.active === true,
        cronExpression,
        timezone,
    };
}
