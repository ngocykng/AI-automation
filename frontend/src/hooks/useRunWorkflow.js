import { useCallback, useState } from "react";
import api from "../services/api";

export default function useRunWorkflow(
    workflowId,
    setRunResult,
    setNodes) {
    const [isRunning, setIsRunning] = useState(false);
    const [runError, setRunError] = useState("");

    // Không truyền triggerId để chạy toàn workflow; truyền ID để chạy riêng nhánh đó.
    const runWorkflow = useCallback(async (triggerNodeId) => {
        setIsRunning(true);
        setRunError("");
        try {
            let activeWorkflowId = workflowId;

            if (!activeWorkflowId) {
                const workflows = await api.get("/workflows");

                if (!workflows.data.length) {
                    throw new Error("Create a workflow before running it.");
                }

                activeWorkflowId = workflows.data[0].id;
            }

            // Giữ input mặc định; chỉ gửi triggerNodeId khi chạy từ nút trên Manual Trigger.
            const payload = { input: "Xin chào AI" };
            if (triggerNodeId) {
                payload.triggerNodeId = triggerNodeId;
            }

            const response = await api.post(
                `/workflows/${activeWorkflowId}/run`,
                payload
            );
            // Lưu kết quả từng node để bảng Run output có thể hiển thị theo node đang chọn.
            const result = response.data;
            const nodeResults = Array.isArray(result?.results) ? result.results : [];
            setRunResult(nodeResults);

            setNodes((prev) =>
                prev.map((node) => {
                    if (
                        node.type === "output" ||
                        node.data?.type === "output"
                    ) {
                        return {
                            ...node,
                            data: {
                                ...node.data,
                                status: "success",
                                result,
                                count: nodeResults.length
                            }
                        };
                    }
                    return node;
                })
            );

        } catch (error) {
            console.error(error);
            setRunError(
                error.response?.data?.message ||
                error.message ||
                "Workflow failed to run."
            );
        } finally {
            setIsRunning(false);
        }
    }, [workflowId, setRunResult, setNodes]);

    return { runWorkflow, isRunning, runError };
}
