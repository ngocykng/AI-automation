import { type Request, type Response } from "express";

import {
    createWorkflow,
    getWorkflowById,
    getWorkflowGraph,
    getWorkflows,
} from "../services/workflowService.js";
import { executeWorkflow } from "../services/engine.js";
import { WorkflowGraphError } from "../services/topologicalSort.js";
import { getNodesByWorkflow } from "../services/nodeService.js";
import { getStartNode } from "../services/workflowService.js";
import { getworkflowRun } from "../queries/workflowQueries.js";
import pool from "../database/connection.js";
import console from "node:console";
import { buildWorkflowExcel } from "../services/exportexel.js";

function getAuthenticatedUserId(req: Request): string | null {
    const rawUserId = (req as Request & { user?: { userId?: unknown } }).user?.userId;
    if (rawUserId === undefined || rawUserId === null || String(rawUserId).trim() === "") {
        return null;
    }
    return String(rawUserId);
}

export const create = async (
    req: Request,
    res: Response
) => {

    try {
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        console.log(req.body);

        const {
            name,
            description
        } = req.body;

        const workflow =
            await createWorkflow(
                name,
                description,
                userId
            );

        res.status(201).json(workflow);

    } catch (error: any) {

        console.error(error);

        res.status(500).json({
            message: error.message
        });

    }

};
export const getAll = async (
    req: Request,
    res: Response
) => {

    try {
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const workflows =
            await getWorkflows(userId);

        res.json(workflows);

    } catch (error: any) {

        console.error(error);

        res.status(500).json({
            message: error.message
        });

    }

};
export const getGraph = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id || Array.isArray(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        const graph = await getWorkflowGraph(id);

        res.json(graph);
    } catch (error: any) {
        console.error(error);
        res.status(500).json({
            message: error.message
        });
    }
}
export const runWorkflow = async (
    req: Request,
    res: Response
) => {

    try {

        const { id } = req.params;
        const { input, triggerNodeId } = req.body ?? {};

        if (!id || Array.isArray(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // triggerNodeId không bắt buộc: có ID thì chạy nhánh từ Manual Trigger,
        // không có ID thì chạy toàn bộ đồ thị.
        if (
            triggerNodeId !== undefined &&
            (typeof triggerNodeId !== "string" || !triggerNodeId.trim())
        ) {
            return res.status(400).json({
                message: "Invalid Manual Trigger node ID"
            });
        }

        const workflow =
            await getWorkflowGraph(id);

        // Xác nhận trigger thuộc workflow hiện tại trước khi gọi engine.
        if (triggerNodeId) {
            const triggerNode = workflow.nodes.find(
                (node: { id: string; type: string }) =>
                    String(node.id) === triggerNodeId &&
                    (node.type === "manual_trigger" || node.type === "schedule_trigger")
            );
            if (!triggerNode) {
                return res.status(400).json({
                    message: "The selected node is not a trigger in this workflow"
                });
            }
        }

        const rawUserId = (req as Request & { user?: { userId?: unknown } }).user?.userId;
        const userId = rawUserId !== undefined && rawUserId !== null ? String(rawUserId) : undefined;

        const result =
            await executeWorkflow(
                id,
                input,
                workflow.nodes,
                workflow.connections,
                triggerNodeId,
                userId
            );

        res.json(result);

    } catch (error) {

        console.error(error);

        if (error instanceof WorkflowGraphError) {
            return res.status(400).json({
                message: error.message
            });
        }

        res.status(500).json({
            message:
                "Error occurred while running workflow"
        });
    }
};
export const getWorkflow = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        if (!id || Array.isArray(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }
        const workflow = await getWorkflowById(id);
        res.json({ workflow });
    } catch (error: any) {
        res.status(404).json({ message: error.message });
    }
};
export const getRun = async (
    req: Request,
    res: Response
) => {
    const { id } = req.params;

    const result = await pool.query(
        `
        SELECT *
        FROM workflow_runs
        WHERE workflow_id = $1
        ORDER BY created_at DESC
        `
        , [id]
    )
    res.json(result.rows);
}
export const getworkflowRunsbyId = async (
    req: Request,
    res: Response
) => {
    const { id } = req.params;
    if (!id || Array.isArray(id)) {
        return res.status(400).json({
            message: "Invalid workflow ID"
        });
    }
    const runs = await getworkflowRun(id);
    res.json(runs);
}
export const exprtworkflowExcel = async (
    req: Request,
    res: Response
) => {

    const { id } = req.params;

    if (!id || Array.isArray(id)) {
        return res.status(400).json({
            message: "Invalid workflow ID"
        });
    }

    const runs = await getworkflowRun(id);

    if (!runs.length) {
        return res.status(404).json({
            message: "No workflow runs found"
        });
    }

    const lastRun = runs[0];

    const workbook = await buildWorkflowExcel(lastRun.id);

    res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.setHeader(
        "Content-Disposition",
        `attachment; filename=workflow_${id}_results.xlsx`
    );

    await workbook.xlsx.write(res);

    res.end();
};