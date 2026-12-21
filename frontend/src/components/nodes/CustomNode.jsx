import { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import { Play } from "lucide-react";
import { getNodeConfig } from "../workflow/nodeRegistry";
import "./CustomNode.css";

// Custom node renderer used by every node on the canvas. Reads its
// visual config from nodeRegistry so each type gets its own color,
// icon, and category. Selected state is provided by @xyflow/react
// via the `selected` prop — we use it to draw a focus ring.
function CustomNode({ id, data, selected, onRunTrigger, isRunning }) {
    const config = getNodeConfig(data?.type);
    const Icon = config.icon;

    // Display helpers — keep the body compact so long configs don't
    // blow up the node height on the canvas.
    const modelName = data?.config?.model;
    const promptText = data?.config?.prompt || data?.label || "";
    const emailTo = data?.config?.to;
    const emailSubject = data?.config?.subject;
    const emailOperation = data?.config?.operation || "send";
    const emailQuery = data?.config?.query;
    const httpMethod = (data?.config?.method || "GET").toUpperCase();
    const httpUrl = data?.config?.url;
    const scheduleConfig = data?.config || {};

    return (
        <div
            className={`custom-node ${selected ? "is-selected" : ""}`}
            style={{
                "--node-color": config.color,
                "--node-bg": config.bg,
                "--node-border": config.border,
            }}
        >
            {/* Manual Trigger là điểm bắt đầu nên chỉ có cổng nối đi ra. */}
            {data?.type !== "manual_trigger" && data?.type !== "schedule_trigger" && (
                <Handle
                    type="target"
                    position={Position.Left}
                    className="custom-node-handle"
                />
            )}

            {/* Header: icon chip + label + type badge */}
            <div className="custom-node-header">
                <div
                    className="custom-node-icon"
                    style={{
                        background: config.bg,
                        color: config.color,
                        borderColor: config.border,
                    }}
                >
                    <Icon size={16} strokeWidth={2.4} />
                </div>

                <div className="custom-node-title">
                    <div className="custom-node-label">
                        {data?.label || config.label}
                    </div>
                    <div className="custom-node-type">
                        {config.label}
                    </div>
                </div>
            </div>

            {/* Body: config preview. We try to show whatever the node
                has configured so the user can recognize it at a glance
                without opening the settings panel. */}
            <div className="custom-node-body">
                {/* Nút này gửi ID của trigger để backend chỉ chạy luồng tương ứng. */}
                {data?.type === "manual_trigger" ? (
                    <button
                        className="nodrag nopan custom-node-run-button"
                        type="button"
                        disabled={isRunning}
                        onMouseDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                            event.stopPropagation();
                            onRunTrigger?.(id);
                        }}
                    >
                        <Play size={12} fill="currentColor" />
                        {isRunning ? "Running..." : "Run this flow"}
                    </button>
                ) : data?.type === "schedule_trigger" ? (
                    <>
                        <div className="custom-node-row">
                            <span className="custom-node-key">Schedule</span>
                            <span className="custom-node-val">{scheduleConfig.cronExpression || "0 9 * * *"}</span>
                        </div>
                        <div className="custom-node-row">
                            <span className="custom-node-key">Status</span>
                            <span className="custom-node-val">
                                {scheduleConfig.active ? "Active" : "Inactive"}
                            </span>
                        </div>
                    </>
                ) : data?.type === "http" ? (
                    <>
                        <div className="custom-node-row">
                            <span className="custom-node-key">Method</span>
                            <span className="custom-node-val">{httpMethod}</span>
                        </div>
                        {httpUrl && (
                            <div className="custom-node-prompt">
                                {httpUrl.length > 60
                                    ? httpUrl.slice(0, 60) + "…"
                                    : httpUrl}
                            </div>
                        )}
                    </>
                ) : data?.type === "email" ? (
                    <>
                        <div className="custom-node-row">
                            <span className="custom-node-key">Operation</span>
                            <span className="custom-node-val">{emailOperation === "read" ? "Read" : "Send"}</span>
                        </div>
                        {emailOperation === "read" && emailQuery ? (
                            <div className="custom-node-prompt">
                                {emailQuery.length > 60 ? emailQuery.slice(0, 60) + "…" : emailQuery}
                            </div>
                        ) : emailTo ? (
                            <div className="custom-node-row">
                                <span className="custom-node-key">To</span>
                                <span className="custom-node-val">{emailTo}</span>
                            </div>
                        ) : null}
                        {emailOperation !== "read" && emailSubject && (
                            <div className="custom-node-prompt">
                                {emailSubject.length > 60
                                    ? emailSubject.slice(0, 60) + "…"
                                    : emailSubject}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        {modelName && (
                            <div className="custom-node-row">
                                <span className="custom-node-key">Model</span>
                                <span className="custom-node-val">{modelName}</span>
                            </div>
                        )}
                        {promptText && (
                            <div className="custom-node-prompt">
                                {promptText.length > 60
                                    ? promptText.slice(0, 60) + "…"
                                    : promptText}
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Output handle on the right edge */}
            <Handle
                type="source"
                position={Position.Right}
                className="custom-node-handle"
            />
        </div>
    );
}

export default memo(CustomNode);
