import api from "../../services/api";
import {
    useState,
    useRef,
    useEffect,
} from "react";
// import { updateNode } from "../../services/nodeService";
import { useParams } from "react-router-dom";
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

    if (nodeType === "http") {
        const method = (nodeConfig.method || "GET").toUpperCase();
        const updateHttpField = (field, value) => {
            const update = {
                ...selectedNode,
                config: {
                    ...nodeConfig,
                    [field]: value,
                },
            };
            setSelectedNode(update);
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
                        const update = {
                            ...selectedNode,
                            label: e.target.value,
                        };
                        setSelectedNode(update);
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
        const updateEmailField = (field, value) => {
            const update = {
                ...selectedNode,
                config: {
                    ...nodeConfig,
                    [field]: value,
                },
            };
            setSelectedNode(update);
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
                        const update = {
                            ...selectedNode,
                            label: e.target.value,
                        };
                        setSelectedNode(update);
                        triggerautoSave(update);
                    }}
                />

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
                    const update = {
                        ...selectedNode,
                        label: e.target.value
                    };
                    setSelectedNode(update)
                    triggerautoSave();
                }
                }
            />
            <label>Model</label>

            <select
                style={{ width: "100%", marginBottom: "18px" }}
                value={
                    selectedNode.config?.model ||
                    (selectedNode.config?.provider === "groq"
                        ? "llama-3.1-8b-instant"
                        : "gemini-2.5-flash")
                }
                onChange={(e) => {
                    const update = {
                        ...selectedNode,
                        config: {
                            ...selectedNode.config,
                            model: e.target.value,
                        },
                    };
                    setSelectedNode(update);
                    triggerautoSave();
                }}
            >
                {selectedNode.config?.provider === "groq" ? (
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
                    selectedNode.config?.prompt || selectedNode.data?.config?.prompt || ""
                }
                onChange={(e) => {
                    const update = {
                        ...selectedNode,
                        config: {
                            ...selectedNode.config,
                            prompt: e.target.value
                        }
                    };
                    setSelectedNode(update);
                    triggerautoSave();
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
