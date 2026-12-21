import { createContext, useContext, useMemo } from "react";
import {
    ReactFlow,
    Background,
    Controls
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import CustomNode from "../nodes/CustomNode";
import { useTheme } from "../../context/ThemeContext.js";

const RunTriggerContext = createContext({
    onRunTrigger: () => {},
    isRunning: false,
});

// Giữ loại node React Flow ổn định, đồng thời truyền trạng thái chạy
// và callback tới nút Run nằm bên trong từng Manual Trigger.
function WorkflowNode(props) {
    const { onRunTrigger, isRunning } = useContext(RunTriggerContext);
    return (
        <CustomNode
            {...props}
            onRunTrigger={onRunTrigger}
            isRunning={isRunning}
        />
    );
}

const nodeTypes = {
    custom: WorkflowNode,
};

export default function ReactFlowArea({
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onNodeDragStop,
    onNodeClick,
    onDrop,
    onDragOver,
    onRunTrigger,
    isRunning,
}) {
    const { theme } = useTheme();
    // Provider giúp node tùy biến nhận callback mà không tạo lại nodeTypes mỗi lần render.
    const runTriggerContext = useMemo(
        () => ({ onRunTrigger, isRunning }),
        [onRunTrigger, isRunning]
    );

    return (
        <RunTriggerContext.Provider value={runTriggerContext}>
            <ReactFlow
                style={{ width: "100%", height: "100%" }}
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                onDrop={onDrop}
                onDragOver={onDragOver}
                fitView
            >
                <Background color={theme === "dark" ? "#514a61" : "#cbd5e1"} />
                <Controls />
            </ReactFlow>
        </RunTriggerContext.Provider>
    );
}