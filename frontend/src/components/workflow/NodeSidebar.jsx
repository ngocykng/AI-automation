import api from "../../services/api";
import {
    useState,
    useRef,
    useEffect,
} from "react";
import "./NodeSidebar.css";
// import { updateNode } from "../../services/nodeService";
import { useParams } from "react-router-dom";

const DAYS_OF_WEEK = [
    { value: "1", label: "Thứ Hai" },
    { value: "2", label: "Thứ Ba" },
    { value: "3", label: "Thứ Tư" },
    { value: "4", label: "Thứ Năm" },
    { value: "5", label: "Thứ Sáu" },
    { value: "6", label: "Thứ Bảy" },
    { value: "0", label: "Chủ Nhật" },
];

function parseSimpleSchedule(expression) {
    const dailyOrWeekly = expression?.match(/^(\d{1,2}) (\d{1,2}) \* \* (\*|[0-6])$/);
    if (dailyOrWeekly) {
        return {
            frequency: dailyOrWeekly[3] === "*" ? "daily" : "weekly",
            time: `${dailyOrWeekly[2].padStart(2, "0")}:${dailyOrWeekly[1].padStart(2, "0")}`,
            day: dailyOrWeekly[3] === "*" ? "1" : dailyOrWeekly[3],
        };
    }

    if (expression === "0 * * * *") {
        return { frequency: "hourly", time: "09:00", day: "1" };
    }
    return null;
}

function buildSimpleCron(frequency, time, day) {
    if (frequency === "hourly") return "0 * * * *";
    const [hour, minute] = time.split(":");
    return frequency === "weekly"
        ? `${Number(minute)} ${Number(hour)} * * ${day}`
        : `${Number(minute)} ${Number(hour)} * * *`;
}

export default function NodeSidebar({
    selectedNode,
    setSelectedNode,
    loadWorkflow,
    setNodes,
}) {
    const { id: workflowId } = useParams();
    const [saving, setSaving] =
        useState(false);
    const [gmailConnected, setGmailConnected] = useState(null);
    const [gmailError, setGmailError] = useState("");
    const [scheduleError, setScheduleError] = useState("");
    const [scheduleEditor, setScheduleEditor] = useState(null);
    const saveTimeout = useRef(null);
    const nodeType = selectedNode?.type || selectedNode?.data?.type;

    useEffect(() => {
        if (nodeType !== "email") return;
        let cancelled = false;
        api.get("/auth/gmail/status")
            .then((res) => {
                if (!cancelled) {
                    setGmailConnected(Boolean(res.data?.connected));
                    setGmailError("");
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setGmailConnected(null);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [nodeType, selectedNode?.id]);

    if (!selectedNode) return null;

    console.log(selectedNode);

    const handsave = async () => {
        try {
            setSaving(true);

            const res = await api.put(
                `/nodes/${selectedNode.id}`,
                selectedNode
            );

            // cập nhật lại state bằng dữ liệu từ backend
            setSelectedNode(res.data);

            await loadWorkflow();

            console.log("SelectedNode after update:", res.data);
            console.log("Prompt:", res.data.config?.prompt);
        } catch (err) {
            console.error("Save error:", err);
        } finally {
            setSaving(false);
        }
    };

    const triggerautoSave = (nodeToSave = selectedNode) => {
        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
        }
        saveTimeout.current = setTimeout(async () => {
            try {
                setSaving(true);
                await api.put(
                    `/nodes/${nodeToSave.id}`,
                    nodeToSave
                );
            } finally {
                setSaving(false);
            }
        }, 500);
    }
    const handdelete = async () => {
        try {
            await api.delete(
                `/nodes/${selectedNode.id}`
            );
            setNodes((prev) =>
                prev.filter(
                    (n) => n.id !== selectedNode.id
                )
            );

            setSelectedNode(null);
        } catch (err) {
            console.error("Delete failed", err);
        }
    }
    const handleExport = async () => {
        try {
            const response = await api.get(
                `/workflows/${workflowId}/export`,
                { responseType: "blob" }
            );
            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = url;
            link.download = `workflow_${workflowId}_results.xlsx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Export failed", err);
        }
    }
    const nodeConfig = selectedNode?.config || selectedNode?.data?.config || {};
    const applyNodeUpdate = (update) => {
        setSelectedNode(update);
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === update.id
                    ? {
                        ...node,
                        ...update,
                        data: {
                            ...node.data,
                            ...update.data,
                            ...(update.label !== undefined
                                ? { label: update.label }
                                : {}),
                            ...(update.config !== undefined
                                ? { config: update.config }
                                : {}),
                        },
                    }
                    : node
            )
        );
    };

    if (nodeType === "schedule_trigger") {
        const cronExpression = nodeConfig.cronExpression || "0 9 * * *";
        const parsedSimpleSchedule = parseSimpleSchedule(cronExpression);
        const scheduleEditorMode = scheduleEditor?.nodeId === String(selectedNode.id)
            ? scheduleEditor.mode
            : parsedSimpleSchedule ? "simple" : "advanced";
        const simpleSchedule = parsedSimpleSchedule || {
            frequency: "daily",
            time: "09:00",
            day: "1",
        };

        const updateScheduleField = (field, value) => {
            setScheduleError("");
            const updatedConfig = {
                ...nodeConfig,
                [field]: value,
            };
            applyNodeUpdate({
                ...selectedNode,
                config: {
                    ...updatedConfig,
                },
                data: {
                    ...selectedNode.data,
                    config: updatedConfig,
                },
            });
        };

        const updateSimpleSchedule = (frequency, time, day) => {
            updateScheduleField(
                "cronExpression",
                buildSimpleCron(frequency, time, day)
            );
        };

        const saveSchedule = async () => {
            try {
                setSaving(true);
                setScheduleError("");
                const response = await api.put(
                    `/nodes/${selectedNode.id}`,
                    selectedNode
                );
                setSelectedNode(response.data);
                await loadWorkflow();
            } catch (error) {
                setScheduleError(
                    error.response?.data?.message || "Không thể lưu lịch chạy."
                );
            } finally {
                setSaving(false);
            }
        };

        return (
            <div className="node-settings-panel">
                <div className="node-settings-heading">
                    <h2>Schedule Trigger</h2>
                    <button type="button" onClick={() => setSelectedNode(null)}>X</button>
                </div>

                <label htmlFor="schedule-label">Tên node</label>
                <input
                    id="schedule-label"
                    value={selectedNode.label || selectedNode.data?.label || ""}
                    onChange={(event) => {
                        const label = event.target.value;
                        applyNodeUpdate({
                            ...selectedNode,
                            label,
                            data: { ...selectedNode.data, label },
                        });
                    }}
                />

                <div className="schedule-editor-toggle" role="group" aria-label="Cách cấu hình lịch">
                    <button
                        type="button"
                        className={scheduleEditorMode === "simple" ? "is-selected" : ""}
                        onClick={() => {
                            if (!parsedSimpleSchedule) {
                                updateSimpleSchedule("daily", "09:00", "1");
                            }
                            setScheduleEditor({
                                nodeId: String(selectedNode.id),
                                mode: "simple",
                            });
                        }}
                    >
                        Cấu hình đơn giản
                    </button>
                    <button
                        type="button"
                        className={scheduleEditorMode === "advanced" ? "is-selected" : ""}
                        onClick={() => setScheduleEditor({
                            nodeId: String(selectedNode.id),
                            mode: "advanced",
                        })}
                    >
                        Cron nâng cao
                    </button>
                </div>

                {scheduleEditorMode === "simple" ? (
                    <>
                        <label htmlFor="schedule-frequency">Tần suất</label>
                        <select
                            id="schedule-frequency"
                            value={simpleSchedule.frequency}
                            onChange={(event) => updateSimpleSchedule(
                                event.target.value,
                                simpleSchedule.time,
                                simpleSchedule.day
                            )}
                        >
                            <option value="hourly">Mỗi giờ</option>
                            <option value="daily">Mỗi ngày</option>
                            <option value="weekly">Mỗi tuần</option>
                        </select>

                        {simpleSchedule.frequency !== "hourly" && (
                            <>
                                {simpleSchedule.frequency === "weekly" && (
                                    <>
                                        <label htmlFor="schedule-weekday">Ngày chạy</label>
                                        <select
                                            id="schedule-weekday"
                                            value={simpleSchedule.day}
                                            onChange={(event) => updateSimpleSchedule(
                                                "weekly",
                                                simpleSchedule.time,
                                                event.target.value
                                            )}
                                        >
                                            {DAYS_OF_WEEK.map((day) => (
                                                <option key={day.value} value={day.value}>
                                                    {day.label}
                                                </option>
                                            ))}
                                        </select>
                                    </>
                                )}
                                <label htmlFor="schedule-time">Giờ chạy</label>
                                <input
                                    id="schedule-time"
                                    type="time"
                                    value={simpleSchedule.time}
                                    onChange={(event) => updateSimpleSchedule(
                                        simpleSchedule.frequency,
                                        event.target.value || "09:00",
                                        simpleSchedule.day
                                    )}
                                />
                            </>
                        )}
                        <p className="schedule-help">
                            {simpleSchedule.frequency === "hourly"
                                ? "Lịch chạy vào đầu mỗi giờ."
                                : "Thời gian được tính theo múi giờ bên dưới."}
                        </p>
                    </>
                ) : (
                    <>
                        <label htmlFor="schedule-cron">Cron expression</label>
                        <input
                            id="schedule-cron"
                            type="text"
                            placeholder="0 9 * * *"
                            value={nodeConfig.cronExpression || "0 9 * * *"}
                            onChange={(event) => updateScheduleField("cronExpression", event.target.value)}
                        />
                        <p className="schedule-help">
                            Ví dụ: <code>0 9 * * *</code> chạy mỗi ngày lúc 09:00; <code>*/5 * * * *</code> chạy mỗi 5 phút.
                        </p>
                    </>
                )}

                <label htmlFor="schedule-timezone">Múi giờ</label>
                <input
                    id="schedule-timezone"
                    type="text"
                    placeholder="Asia/Ho_Chi_Minh"
                    value={nodeConfig.timezone || "Asia/Ho_Chi_Minh"}
                    onChange={(event) => updateScheduleField("timezone", event.target.value)}
                />

                <label className="schedule-active-toggle">
                    <input
                        type="checkbox"
                        checked={nodeConfig.active === true}
                        onChange={(event) => updateScheduleField("active", event.target.checked)}
                    />
                    <span>Active schedule</span>
                </label>

                {scheduleError && <p className="schedule-error" role="alert">{scheduleError}</p>}
                <button type="button" disabled={saving} onClick={saveSchedule}>
                    {saving ? "Đang lưu..." : "Lưu lịch chạy"}
                </button>
                <button
                    type="button"
                    className="schedule-delete"
                    onClick={handdelete}
                >
                    Xóa node
                </button>
            </div>
        );
    }

    if (nodeType === "http") {
        const method = (nodeConfig.method || "GET").toUpperCase();
        const updateHttpField = (field, value) => {
            const updatedConfig = { ...nodeConfig, [field]: value };
            const update = {
                ...selectedNode,
                config: updatedConfig,
                data: { ...selectedNode.data, config: updatedConfig },
            };
            applyNodeUpdate(update);
            triggerautoSave(update);
        };

        return (
            <div
                style={{
                    position: "absolute",
                    right: 0,
                    top: 0,
                    width: "300px",
                    height: "100%",
                    background: "var(--surface)",
                    color: "var(--text-primary)",
                    padding: "20px",
                    overflowY: "auto",
                    borderLeft: "1px solid #333"
                }}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                    }}
                >
                    <h2>HTTP Settings</h2>
                    <button onClick={() => setSelectedNode(null)}>X</button>
                </div>

                <label>Label</label>
                <input
                    style={{ width: "100%", marginBottom: "10px" }}
                    value={selectedNode.label || selectedNode.data?.label || ""}
                    onChange={(e) => {
                        const label = e.target.value;
                        const update = {
                            ...selectedNode,
                            label,
                            data: { ...selectedNode.data, label },
                        };
                        applyNodeUpdate(update);
                        triggerautoSave(update);
                    }}
                />

                <label>Method</label>
                <select
                    style={{ width: "100%", marginBottom: "10px" }}
                    value={method}
                    onChange={(e) => updateHttpField("method", e.target.value)}
                >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="PATCH">PATCH</option>
                    <option value="DELETE">DELETE</option>
                </select>

                <label>URL</label>
                <input
                    type="url"
                    placeholder="https://api.example.com/data"
                    style={{ width: "100%", marginBottom: "10px" }}
                    value={nodeConfig.url || ""}
                    onChange={(e) => updateHttpField("url", e.target.value)}
                />

                <label>Headers (JSON, optional)</label>
                <textarea
                    placeholder='{"Authorization": "Bearer ..."}'
                    style={{ width: "100%", height: "70px", marginBottom: "10px" }}
                    value={typeof nodeConfig.headers === "string" ? nodeConfig.headers : nodeConfig.headers ? JSON.stringify(nodeConfig.headers, null, 2) : ""}
                    onChange={(e) => updateHttpField("headers", e.target.value)}
                />

                {method !== "GET" && method !== "DELETE" && (
                    <>
                        <label>Body (optional, supports {"{{input}}"})</label>
                        <textarea
                            placeholder='{"data": "{{input}}"}'
                            style={{ width: "100%", height: "100px", marginBottom: "10px" }}
                            value={nodeConfig.body || ""}
                            onChange={(e) => updateHttpField("body", e.target.value)}
                        />
                    </>
                )}

                <button disabled={saving} onClick={handsave}>
                    Save
                </button>
                <button
                    style={{
                        marginLeft: "10px",
                        backgroundColor: "red",
                        color: "var(--text-primary)"
                    }}
                    onClick={handdelete}
                >
                    Delete
                </button>
            </div>
        );
    }

    if (nodeType === "email") {
        const emailOperation = nodeConfig.operation || "send";
        const emailOutputFields = Array.isArray(nodeConfig.outputFields)
            ? nodeConfig.outputFields
            : ["from", "to", "subject", "date", "snippet", "body"];

        const updateEmailField = (field, value) => {
            const updatedConfig = {
                ...nodeConfig,
                [field]: value,
            };
            const update = {
                ...selectedNode,
                config: updatedConfig,
                data: {
                    ...selectedNode.data,
                    config: updatedConfig,
                },
            };
            applyNodeUpdate(update);
            triggerautoSave(update);
        };

        const handleConnectGmail = async () => {
            try {
                setGmailError("");
                const { data } = await api.get("/auth/gmail/url");
                window.open(data.url, "_blank", "noopener,noreferrer");
            } catch (err) {
                setGmailError(
                    err.response?.data?.message || "Could not start Gmail authorization."
                );
            }
        };

        return (
            <div
                style={{
                    position: "absolute",
                    right: 0,
                    top: 0,
                    width: "300px",
                    height: "100%",
                    background: "var(--surface)",
                    color: "var(--text-primary)",
                    padding: "20px",
                    overflowY: "auto",
                    borderLeft: "1px solid #333"
                }}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                    }}
                >
                    <h2>Email Settings</h2>
                    <button onClick={() => setSelectedNode(null)}>X</button>
                </div>

                <label>Label</label>
                <input
                    style={{ width: "100%", marginBottom: "10px" }}
                    value={selectedNode.label || selectedNode.data?.label || ""}
                    onChange={(e) => {
                        const label = e.target.value;
                        const update = {
                            ...selectedNode,
                            label,
                            data: { ...selectedNode.data, label },
                        };
                        applyNodeUpdate(update);
                        triggerautoSave(update);
                    }}
                />

                <label htmlFor="email-operation">Operation</label>
                <select
                    id="email-operation"
                    style={{ width: "100%", marginBottom: "10px" }}
                    value={emailOperation}
                    onChange={(event) => updateEmailField("operation", event.target.value)}
                >
                    <option value="send">Send email</option>
                    <option value="read">Read emails</option>
                </select>

                {emailOperation === "read" ? (
                    <>
                        <label htmlFor="email-query">Gmail search query</label>
                        <input
                            id="email-query"
                            type="text"
                            placeholder="in:inbox newer_than:7d"
                            style={{ width: "100%", marginBottom: "6px" }}
                            value={nodeConfig.query || ""}
                            onChange={(event) => updateEmailField("query", event.target.value)}
                        />
                        <small style={{ display: "block", marginBottom: "10px", color: "var(--text-secondary)" }}>
                            Ví dụ: from:example@gmail.com subject:invoice
                        </small>

                        <label htmlFor="email-max-results">Maximum emails (1–50)</label>
                        <input
                            id="email-max-results"
                            type="number"
                            min="1"
                            max="50"
                            style={{ width: "100%", marginBottom: "10px" }}
                            value={nodeConfig.maxResults ?? 10}
                            onChange={(event) => updateEmailField(
                                "maxResults",
                                event.target.value === "" ? "" : Number(event.target.value)
                            )}
                        />

                        <label htmlFor="email-output-fields">Output fields</label>
                        <select
                            id="email-output-fields"
                            multiple
                            size={6}
                            style={{ width: "100%", marginBottom: "6px" }}
                            value={emailOutputFields}
                            onChange={(event) => updateEmailField(
                                "outputFields",
                                Array.from(event.target.selectedOptions, (option) => option.value)
                            )}
                        >
                            <option value="from">From</option>
                            <option value="to">To</option>
                            <option value="subject">Subject</option>
                            <option value="date">Date</option>
                            <option value="snippet">Snippet</option>
                            <option value="body">Body</option>
                        </select>
                        <small style={{ display: "block", marginBottom: "10px", color: "var(--text-secondary)" }}>
                            Giữ Ctrl (Windows) hoặc Command (Mac) để chọn nhiều trường.
                        </small>
                    </>
                ) : (
                    <>
                        <label>To</label>
                        <input
                            type="text"
                            placeholder="user@example.com, team@example.com"
                            style={{ width: "100%", marginBottom: "10px" }}
                            value={nodeConfig.to || ""}
                            onChange={(e) => updateEmailField("to", e.target.value)}
                        />

                        <label>Subject</label>
                        <input
                            type="text"
                            placeholder="Workflow Notification"
                            style={{ width: "100%", marginBottom: "10px" }}
                            value={nodeConfig.subject || ""}
                            onChange={(e) => updateEmailField("subject", e.target.value)}
                        />

                        <label>Body</label>
                        <textarea
                            placeholder="Leave empty to send previous node output, or use {{input}}"
                            style={{ width: "100%", height: "140px", marginBottom: "10px" }}
                            value={nodeConfig.body || ""}
                            onChange={(e) => updateEmailField("body", e.target.value)}
                        />
                    </>
                )}

                <div style={{ marginBottom: "14px" }}>
                    <div style={{ fontSize: "12px", marginBottom: "6px", color: gmailConnected ? "#4ade80" : "#fbbf24" }}>
                        Gmail: {gmailConnected === null ? "Unknown" : gmailConnected ? "Connected" : "Not connected"}
                    </div>
                    <button
                        type="button"
                        onClick={handleConnectGmail}
                    >
                        {gmailConnected ? "Reconnect Gmail" : "Connect Gmail"}
                    </button>
                    {gmailError && (
                        <div style={{ fontSize: "12px", color: "#f87171", marginTop: "6px" }}>
                            {gmailError}
                        </div>
                    )}
                </div>

                <button disabled={saving} onClick={handsave}>
                    Save
                </button>
                <button
                    style={{
                        marginLeft: "10px",
                        backgroundColor: "red",
                        color: "var(--text-primary)"
                    }}
                    onClick={handdelete}
                >
                    Delete
                </button>
            </div>
        );
    }

    if (
        selectedNode?.type === "output" ||
        selectedNode?.data?.type === "output"
    ) {

        console.log("Output node selected, workflowId:", workflowId);
        return (
            <div
                style={{
                    position: "absolute",
                    right: 0,
                    top: 0,
                    width: "300px",
                    height: "100%",
                    background: "var(--surface)",
                    color: "var(--text-primary)",
                    padding: "20px",
                    overflowY: "auto",
                    borderLeft: "1px solid #333"
                }}
            >
                <h2>Output Node</h2>

                <p>
                    Status:
                    {selectedNode.data?.status || "N/A"}
                </p>

                <p>
                    Results:
                    {selectedNode.data?.count || 0}
                </p>
                <button
                    onClick={handleExport}
                >
                    Export Excel
                </button>
                <button
                    onClick={() =>
                        setSelectedNode(null)
                    }
                >
                    Close
                </button>
                <button
                    onClick={handdelete}
                >
                    delete
                </button>
            </div>
        );
    }


    return (

        <div
            style={{
                position: "absolute",
                right: 0,
                top: 0,
                width: "300px",
                height: "100%",
                background: "var(--surface)",
                color: "var(--text-primary)",
                padding: "20px",
                overflowY: "auto",
                borderLeft: "1px solid #333"
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}
            >
                <h2>Node Settings</h2>
                <button
                    onClick={() =>
                        setSelectedNode(null)
                    }
                >
                    X
                </button>
            </div>

            <label>Label</label>

            <input
                style={{
                    width: "100%",
                    marginBottom: "10px"
                }}
                value={selectedNode.label || selectedNode.data?.label || ""}
                onChange={(e) => {
                    const label = e.target.value;
                    const update = {
                        ...selectedNode,
                        label,
                        data: { ...selectedNode.data, label },
                    };
                    applyNodeUpdate(update);
                    triggerautoSave(update);
                }
                }
            />
            <label>Model</label>

            <select
                style={{ width: "100%", marginBottom: "18px" }}
                value={
                    nodeConfig.model ||
                    (nodeConfig.provider === "groq"
                        ? "llama-3.1-8b-instant"
                        : "gemini-2.5-flash")
                }
                onChange={(e) => {
                    const updatedConfig = {
                        ...nodeConfig,
                        model: e.target.value,
                    };
                    const update = {
                        ...selectedNode,
                        config: updatedConfig,
                        data: { ...selectedNode.data, config: updatedConfig },
                    };
                    applyNodeUpdate(update);
                    triggerautoSave(update);
                }}
            >
                {nodeConfig.provider === "groq" ? (
                    <>
                        <option value="llama-3.1-8b-instant">
                            llama-3.1-8b-instant
                        </option>
                        <option value="llama-3.1-70b-versatile">
                            llama-3.1-70b-versatile
                        </option>
                    </>
                ) : (
                    <>
                        <option value="gemini-2.5-flash">
                            gemini-2.5-flash
                        </option>
                        <option value="gemini-1.5-pro">
                            gemini-1.5-pro
                        </option>
                    </>
                )}
            </select>

            <label>Prompt</label>

            <textarea
                style={{
                    width: "100%",
                    height: "150px"
                }}
                value={
                    nodeConfig.prompt || ""
                }
                onChange={(e) => {
                    const updatedConfig = {
                        ...nodeConfig,
                        prompt: e.target.value,
                    };
                    const update = {
                        ...selectedNode,
                        config: updatedConfig,
                        data: { ...selectedNode.data, config: updatedConfig },
                    };
                    applyNodeUpdate(update);
                    triggerautoSave(update);
                }}
            />

            <button
                disabled={saving}
                onClick={handsave}>
                Save
            </button>
            <button
                style={{
                    marginLeft: "10px",
                    backgroundColor: "red",
                    color: "var(--text-primary)"
                }}
                onClick={handdelete}
            >
                Delete
            </button>
        </div>

    )

}
