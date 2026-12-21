import { v4 as uuidv4 } from "uuid";

import {
    createNodeQuery,
    deleteNodeQuery,
    updateNodeQuery,
    getNodesByWorkflowQuery,
    getNodeByIdQuery,
} from "../queries/nodeQueries.js";
import { config } from "googleapis/build/src/apis/config/index.js";
import { parseScheduleConfig } from "./scheduleConfig.js";


export const createNode = async (
    workflowId: string,
    type: string,
    label: string,
    position_x: number,
    position_y: number,
    config: any
) => {
    const nodeConfig = type === "schedule_trigger"
        ? parseScheduleConfig(config)
        : config;

    return await createNodeQuery(
        uuidv4(),
        workflowId,
        type,
        label,
        position_x,
        position_y,
        nodeConfig
    );

};

export const deleteNode = async (
    id: string
) => {
    return await deleteNodeQuery(
        id
    );

}
export const updateNode = async (id: string, data: any) => {
    const existingNode = await getNodeByIdQuery(id);
    const updateData =
        existingNode?.type === "schedule_trigger" && data.config !== undefined
            ? { ...data, config: parseScheduleConfig(data.config) }
            : data;
    const row = await updateNodeQuery(id, updateData);

    const config = typeof row.config === "string"
        ? JSON.parse(row.config)
        : row.config || {};

    return {
        id: row.id,
        position: { x: row.position_x, y: row.position_y },
        data: { label: row.label, type: row.type },
        config
    };
};


export const DeleteNode = async (
    id: string
) => {
    return await deleteNodeQuery(id);
};
export const getNodesByWorkflow = async (
    workflowId: string
) => {
    return await getNodesByWorkflowQuery(workflowId);
};

export const getNodeById =
    async (id: string) => {

        return await getNodeByIdQuery(id);

    };
