import { exportWorkflowExcel } from "./exportexel.js";
import { readGmailEmails, sendGmailEmail } from "./gmailService.js";
import { executeHttpRequest } from "./httpService.js";
import { runAIAgent } from "./runAIagent.js";
import { searchyoutobe } from "./youtobe.js";

export const nodeRegistry = {
    // Manual Trigger chuyển input ban đầu sang node kế tiếp mà không biến đổi dữ liệu.
    manual_trigger: async (input: unknown) => input,
    schedule_trigger: async (input: unknown) => input,
    http: async (
        input: any,
        config: any
    ) => {
        return await executeHttpRequest(input, config);
    },
    ai: async (
        input: any,
        config: any
    ) => {
        return await runAIAgent(
            typeof input === "string"
                ? input
                : JSON.stringify(input),
            config
        )
    },
    youtube: async (
        input: any,
        config: any
    ) => {
        return await searchyoutobe(input);
    },
    excel: async (
        input: any,
        config: any,
        runId?: string
    ) => {
        if (!runId) {
            throw new Error("Excel node requires a runId from engine");
        }
        await exportWorkflowExcel(runId);
        return "Excel created";
    },
    output: async (
        input: any,
        config: any
    ) => {
        return input;
    },
    merge: async (
        input: any
    ) => {
        return { merged: input };
    },
    email: async (
        input: any,
        config: any,
        _runId?: string,
        userId?: string
    ) => {
        if (config?.operation === "read") {
            return await readGmailEmails(input, config, userId);
        }
        if (config?.operation && config.operation !== "send") {
            throw new Error(`Unsupported email operation: ${config.operation}`);
        }
        return await sendGmailEmail(input, config, userId);
    }

}