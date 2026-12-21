import cron, { type ScheduledTask } from "node-cron";
import pool from "../database/connection.js";
import { getWorkflowGraphQuery } from "../queries/workflowQueries.js";
import { executeWorkflow } from "./engine.js";
import { parseScheduleConfig } from "./scheduleConfig.js";

interface ScheduleRow {
    node_id: string;
    workflow_id: string;
    user_id: string | null;
    config: unknown;
}

interface ActiveTask {
    signature: string;
    task: ScheduledTask;
}

const activeTasks = new Map<string, ActiveTask>();
let refreshInProgress: Promise<void> | null = null;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

async function runScheduledWorkflow(row: ScheduleRow) {
    try {
        const graph = await getWorkflowGraphQuery(row.workflow_id);
        const trigger = graph.nodes.find(
            (node) => String(node.id) === String(row.node_id)
        );
        if (trigger?.type !== "schedule_trigger") {
            return;
        }

        const config = parseScheduleConfig(trigger.config);
        if (!config.active) {
            return;
        }

        await executeWorkflow(
            String(row.workflow_id),
            {
                trigger: "schedule",
                scheduledAt: new Date().toISOString(),
            },
            graph.nodes,
            graph.connections,
            String(row.node_id),
            row.user_id ? String(row.user_id) : undefined
        );
        console.info(`Scheduled workflow ${row.workflow_id} completed.`);
    } catch (error) {
        console.error(
            `Scheduled workflow ${row.workflow_id} failed:`,
            error
        );
    }
}

async function refreshScheduleTasks() {
    const result = await pool.query<ScheduleRow>(`
        SELECT
            n.id AS node_id,
            n.workflow_id,
            w.user_id,
            n.config
        FROM nodes n
        JOIN workflows w ON w.id = n.workflow_id
        WHERE n.type = 'schedule_trigger'
    `);

    const desired = new Map<string, { row: ScheduleRow; signature: string; cronExpression: string; timezone: string }>();

    for (const row of result.rows) {
        try {
            const config = parseScheduleConfig(row.config);
            if (!config.active) {
                continue;
            }
            desired.set(String(row.node_id), {
                row,
                signature: `${row.workflow_id}:${config.cronExpression}:${config.timezone}`,
                cronExpression: config.cronExpression,
                timezone: config.timezone,
            });
        } catch (error) {
            console.error(`Schedule node ${row.node_id} is invalid:`, error);
        }
    }

    for (const [nodeId, current] of activeTasks) {
        const next = desired.get(nodeId);
        if (!next || next.signature !== current.signature) {
            await current.task.stop();
            await current.task.destroy();
            activeTasks.delete(nodeId);
        }
    }

    for (const [nodeId, schedule] of desired) {
        if (activeTasks.has(nodeId)) {
            continue;
        }

        const task = cron.schedule(
            schedule.cronExpression,
            () => runScheduledWorkflow(schedule.row),
            {
                name: `workflow-schedule-${nodeId}`,
                timezone: schedule.timezone,
                noOverlap: true,
            }
        );
        activeTasks.set(nodeId, {
            signature: schedule.signature,
            task,
        });
        console.info(
            `Schedule node ${nodeId} active: "${schedule.cronExpression}" (${schedule.timezone}).`
        );
    }
}

export function refreshSchedules(): Promise<void> {
    if (!refreshInProgress) {
        refreshInProgress = refreshScheduleTasks()
            .finally(() => {
                refreshInProgress = null;
            });
    }
    return refreshInProgress;
}

export async function startScheduleScheduler() {
    await refreshSchedules();
    if (!refreshTimer) {
        refreshTimer = setInterval(() => {
            void refreshSchedules().catch((error) => {
                console.error("Could not refresh workflow schedules:", error);
            });
        }, 30_000);
        refreshTimer.unref();
    }
}
