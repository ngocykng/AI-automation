import ExcelJS from "exceljs";
import { getNodeRunsByRunId } from "../queries/nodeRunQueries.js";

interface VideoSummary {
    channelName: string;
    title: string;
    mainTopic: string;
}

const cleanText = (value: unknown): string => {
    if (typeof value !== "string" && typeof value !== "number") {
        return "";
    }

    return String(value)
        .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
};

const parseVideoSummaries = (output: unknown): VideoSummary[] => {
    let data = output;

    if (typeof data === "string") {
        const content = data
            .trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "");

        try {
            data = JSON.parse(content);
        } catch (error) {
            if (!(error instanceof SyntaxError)) {
                throw error;
            }

            const start = content.indexOf("[");
            const end = content.lastIndexOf("]");
            if (start < 0 || end <= start) {
                return [];
            }
            data = JSON.parse(content.slice(start, end + 1));
        }
    }

    if (!Array.isArray(data)) {
        return [];
    }

    return data.flatMap((item): VideoSummary[] => {
        if (item === null || typeof item !== "object") {
            return [];
        }

        const record = item as Record<string, unknown>;
        const summary = {
            channelName: cleanText(record.channelName),
            title: cleanText(record.title),
            mainTopic: cleanText(record.mainTopic),
        };

        return summary.channelName || summary.title || summary.mainTopic
            ? [summary]
            : [];
    });
};

export const buildWorkflowExcel = async (runId: string) => {
    const nodeRuns =
        await getNodeRunsByRunId(runId);

    let summaries: VideoSummary[] = [];
    for (let index = nodeRuns.length - 1; index >= 0; index -= 1) {
        const parsed = parseVideoSummaries(nodeRuns[index].output);
        if (parsed.length > 0) {
            summaries = parsed;
            break;
        }
    }

    if (summaries.length === 0) {
        throw new Error(
            "No video summary output found. Connect a YouTube node to an AI node and run the workflow first."
        );
    }

    const workbook =
        new ExcelJS.Workbook();

    const sheet =
        workbook.addWorksheet("Video Summary");

    sheet.columns = [
        {
            header: "Tên kênh",
            key: "channelName",
            width: 30
        },
        {
            header: "Tiêu đề",
            key: "title",
            width: 60
        },
        {
            header: "Chủ đề chính",
            key: "mainTopic",
            width: 50
        }
    ];

    summaries.forEach(summary => {
        sheet.addRow(summary);
    });

    return workbook;
};

export const exportWorkflowExcel = async (
    runId: string
) => {
    const workbook = await buildWorkflowExcel(runId);
    const filePath =
        `exports/workflow-${runId}.xlsx`;

    await workbook.xlsx.writeFile(
        filePath
    );

    return filePath;
};