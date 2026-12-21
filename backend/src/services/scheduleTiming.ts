import { CronExpressionParser } from "cron-parser";

export function isDueThisMinute(
    cronExpression: string,
    timezone: string,
    minuteStart: number
): boolean {
    const previousOccurrence = CronExpressionParser.parse(cronExpression, {
        currentDate: new Date(minuteStart + 60_000),
        tz: timezone,
    }).prev();

    return previousOccurrence.getTime() === minuteStart;
}
