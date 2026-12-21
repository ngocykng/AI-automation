import { AlertCircle, LoaderCircle, Play, Save, Download, Workflow } from "lucide-react";

// Sticky top toolbar for the editor. Stays visible while the user
// scrolls/zooms the canvas. Primary action (Run) is the only
// filled button — secondary actions are outlined so the eye lands
// on Run first.
export default function RunToolbar({
    onRun,
    onSave,
    workflowName,
    isRunning = false,
    runError = "",
}) {
    return (
        <div style={styles.bar}>
            {/* Left: workflow identity */}
            <div style={styles.left}>
                <div style={styles.logo}>
                    <Workflow size={18} color="#2563eb" strokeWidth={2.2} />
                </div>
                <div>
                    <div style={styles.name}>
                        {workflowName || "Untitled workflow"}
                    </div>
                    <div style={styles.sub}>Visual editor</div>
                </div>
            </div>

            {/* Right: actions. Run is the primary CTA. */}
            <div style={styles.actions}>
                {onSave && (
                    <button
                        onClick={onSave}
                        style={{ ...styles.btn, ...styles.btnGhost }}
                    >
                        <Save size={15} strokeWidth={2.2} />
                        <span>Save</span>
                    </button>
                )}

                {/* Nút trên toolbar không gửi triggerId nên backend chạy toàn workflow. */}
                <button
                    onClick={() => onRun()}
                    disabled={isRunning}
                    style={{
                        ...styles.btn,
                        ...styles.btnPrimary,
                        ...(isRunning ? styles.btnDisabled : {}),
                    }}
                >
                    {isRunning ? (
                        <LoaderCircle size={15} strokeWidth={2.2} className="run-toolbar-spinner" />
                    ) : (
                        <Play size={15} strokeWidth={2.2} fill="currentColor" />
                    )}
                    <span>{isRunning ? "Running..." : "Run workflow"}</span>
                </button>

                <button
                    style={{ ...styles.btn, ...styles.btnGhost }}
                    title="Export"
                >
                    <Download size={15} strokeWidth={2.2} />
                </button>
            </div>
            {runError && (
                <div style={styles.error} role="alert">
                    <AlertCircle size={14} />
                    <span>{runError}</span>
                </div>
            )}
        </div>
    );
}

const styles = {
    bar: {
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 60,
        flexShrink: 0,
        padding: "0 20px",
        background: "var(--surface)",
        borderBottom: "1px solid var(--border)",
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
        fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    left: {
        display: "flex",
        alignItems: "center",
        gap: 12,
    },
    logo: {
        width: 36,
        height: 36,
        background: "#eff6ff",
        borderRadius: 10,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },
    name: {
        fontSize: 14,
        fontWeight: 600,
        color: "var(--text-primary)",
        lineHeight: 1.2,
    },
    sub: {
        fontSize: 11,
        color: "var(--text-secondary)",
        marginTop: 2,
    },
    actions: {
        display: "flex",
        alignItems: "center",
        gap: 8,
    },
    error: {
        position: "absolute",
        top: "calc(100% + 6px)",
        right: 12,
        zIndex: 10,
        display: "flex",
        alignItems: "center",
        gap: 7,
        maxWidth: "min(420px, 90vw)",
        padding: "9px 12px",
        color: "#b94155",
        fontSize: 11,
        background: "var(--surface)",
        border: "1px solid var(--border-strong)",
        borderRadius: 9,
        boxShadow: "var(--surface-shadow)",
    },
    btn: {
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        height: 36,
        padding: "0 14px",
        fontSize: 13,
        fontWeight: 600,
        borderRadius: 8,
        cursor: "pointer",
        transition: "all 0.15s ease",
        border: "1px solid transparent",
        fontFamily: "inherit",
    },
    btnGhost: {
        background: "var(--surface)",
        color: "var(--text-secondary)",
        borderColor: "var(--border-strong)",
    },
    btnPrimary: {
        background: "#10b981",
        color: "#ffffff",
        borderColor: "#10b981",
        boxShadow: "0 1px 2px rgba(16, 185, 129, 0.2)",
    },
    btnDisabled: {
        opacity: 0.55,
        cursor: "not-allowed",
        boxShadow: "none",
    },
};
