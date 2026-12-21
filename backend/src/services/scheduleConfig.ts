import cron from "node-cron";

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

    if (!cron.validate(cronExpression)) {
        throw new ScheduleConfigError("Invalid cron expression.");
    }

    try {
        new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    } catch {
        throw new ScheduleConfigError(`Invalid timezone: ${timezone}`);
    }

    return {
        active: config.active === true,
        cronExpression,
        timezone,
    };
}
