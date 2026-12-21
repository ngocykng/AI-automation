import pool from "../database/connection.js";
import { getWorkflowGraphQuery } from "../queries/workflowQueries.js";
import { executeWorkflow } from "./engine.js";
import { parseScheduleConfig } from "./scheduleConfig.js";
import { isDueThisMinute } from "./scheduleTiming.js";

interface ScheduleRow {
    node_id: string;
    workflow_id: string;
    user_id: string | null;
    config: unknown;
}

let scheduleSchemaPromise: Promise<void> | null = null;

async function ensureScheduleTickTable() {
    if (!scheduleSchemaPromise) {
        scheduleSchemaPromise = (async () => {
            await pool.query(`
                CREATE TABLE IF NOT EXISTS workflow_schedule_ticks (
                    node_id UUID NOT NULL,
                    scheduled_at TIMESTAMPTZ NOT NULL,
                    status TEXT NOT NULL DEFAULT 'running',
                    error TEXT,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (node_id, scheduled_at)
                )
            `);
            await pool.query(`
                CREATE TABLE IF NOT EXISTS workflow_schedule_locks (
                    node_id UUID PRIMARY KEY,
                    lease_until TIMESTAMPTZ NOT NULL
                )
            `);
            await pool.query(`
                DELETE FROM workflow_schedule_ticks
                WHERE scheduled_at < NOW() - INTERVAL '30 days'
            `);
        })().catch((error) => {
            scheduleSchemaPromise = null;
            throw error;
        });
    }
    await scheduleSchemaPromise;
}

export async function runDueScheduleWorkflows(scheduledTime: number) {
    const minuteStart = Math.floor(scheduledTime / 60_000) * 60_000;
    const scheduledAt = new Date(minuteStart);
    await ensureScheduleTickTable();

    const result = await pool.query<ScheduleRow>(`
        SELECT n.id AS node_id, n.workflow_id, w.user_id, n.config
        FROM nodes n
        JOIN workflows w ON w.id = n.workflow_id
        WHERE n.type = 'schedule_trigger'
    `);

    for (const row of result.rows) {
        let config;
        try {
            config = parseScheduleConfig(row.config);
        } catch (error) {
            console.error(`Invalid schedule node ${row.node_id}:`, error);
            continue;
        }

        if (!config.active) continue;

        let due: boolean;
        try {
            due = isDueThisMinute(
                config.cronExpression,
                config.timezone,
                minuteStart
            );
        } catch (error) {
            console.error(`Could not evaluate schedule node ${row.node_id}:`, error);
            continue;
        }
        if (!due) continue;

        const lease = await pool.query<{ node_id: string }>(
            `INSERT INTO workflow_schedule_locks (node_id, lease_until)
             VALUES ($1, NOW() + INTERVAL '30 minutes')
             ON CONFLICT (node_id) DO UPDATE
             SET lease_until = EXCLUDED.lease_until
             WHERE workflow_schedule_locks.lease_until <= NOW()
             RETURNING node_id`,
            [row.node_id]
        );
        if (lease.rows.length === 0) continue;

        try {
            const claimed = await pool.query<{ node_id: string }>(
                `INSERT INTO workflow_schedule_ticks (node_id, scheduled_at)
                 VALUES ($1, $2)
                 ON CONFLICT (node_id, scheduled_at) DO NOTHING
                 RETURNING node_id`,
                [row.node_id, scheduledAt.toISOString()]
            );
            if (claimed.rows.length === 0) continue;

            const graph = await getWorkflowGraphQuery(String(row.workflow_id));
            const trigger = graph.nodes.find(
                (node) => String(node.id) === String(row.node_id)
            );
            if (trigger?.type !== "schedule_trigger") {
                throw new Error("Schedule trigger no longer exists in its workflow.");
            }

            const currentConfig = parseScheduleConfig(trigger.config);
            if (!currentConfig.active) {
                await pool.query(
                    `UPDATE workflow_schedule_ticks
                     SET status = 'skipped'
                     WHERE node_id = $1 AND scheduled_at = $2`,
                    [row.node_id, scheduledAt.toISOString()]
                );
                continue;
            }

            await executeWorkflow(
                String(row.workflow_id),
                {
                    trigger: "schedule",
                    scheduledAt: scheduledAt.toISOString(),
                },
                graph.nodes,
                graph.connections,
                String(row.node_id),
                row.user_id ? String(row.user_id) : undefined
            );

            await pool.query(
                `UPDATE workflow_schedule_ticks
                 SET status = 'success'
                 WHERE node_id = $1 AND scheduled_at = $2`,
                [row.node_id, scheduledAt.toISOString()]
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            await pool.query(
                `UPDATE workflow_schedule_ticks
                 SET status = 'failed', error = $3
                 WHERE node_id = $1 AND scheduled_at = $2`,
                [row.node_id, scheduledAt.toISOString(), message]
            );
            console.error(
                `Scheduled workflow ${row.workflow_id} failed:`,
                error
            );
        } finally {
            await pool.query(
                `UPDATE workflow_schedule_locks
                 SET lease_until = NOW()
                 WHERE node_id = $1`,
                [row.node_id]
            );
        }
    }
}
