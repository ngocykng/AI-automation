interface Node {
    id: string;
}

interface Connection {
    source_node_id: string;
    target_node_id: string;
}

export class WorkflowGraphError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "WorkflowGraphError";
    }
}

// Sắp xếp node theo các cạnh; có triggerId thì chỉ lấy nhánh từ trigger,
// không có triggerId thì sắp xếp toàn bộ workflow.
export function topologicalSort(
    nodes: Node[],
    connections: Connection[],
    triggerNodeId?: string
): string[] {
    const nodeIds = new Set(nodes.map((node) => node.id));
    if (triggerNodeId && !nodeIds.has(triggerNodeId)) {
        throw new WorkflowGraphError(`Trigger node ${triggerNodeId} not found`);
    }

    // Chuyển danh sách connection thành danh sách node kế tiếp của từng node.
    const graph = new Map<string, string[]>();
    for (const node of nodes) {
        graph.set(node.id, []);
    }

    for (const connection of connections) {
        const outgoing = graph.get(connection.source_node_id);
        if (!outgoing) {
            throw new WorkflowGraphError(
                `Source node ${connection.source_node_id} not found`
            );
        }
        if (!nodeIds.has(connection.target_node_id)) {
            throw new WorkflowGraphError(
                `Target node ${connection.target_node_id} not found`
            );
        }
        outgoing.push(connection.target_node_id);
    }

    if (
        triggerNodeId &&
        connections.some((connection) => connection.target_node_id === triggerNodeId)
    ) {
        throw new WorkflowGraphError("Trigger nodes cannot have incoming connections");
    }

    // Chạy từng luồng thì duyệt các node đi tới được từ trigger;
    // chạy toàn workflow thì đưa tất cả node vào đồ thị cần sắp xếp.
    const reachable = new Set<string>();
    if (triggerNodeId) {
        const pending = [triggerNodeId];
        while (pending.length > 0) {
            const current = pending.pop();
            if (!current || reachable.has(current)) {
                continue;
            }
            reachable.add(current);
            for (const next of graph.get(current) || []) {
                pending.push(next);
            }
        }
    } else {
        for (const nodeId of nodeIds) {
            reachable.add(nodeId);
        }
    }

    // Tính bậc vào trong phạm vi cần chạy. Kahn chỉ đưa node bậc vào 0
    // vào hàng đợi; khi xử lý cạnh thì giảm bậc node đích tương ứng.
    const inDegree = new Map<string, number>();
    for (const nodeId of reachable) {
        inDegree.set(nodeId, 0);
    }
    for (const connection of connections) {
        if (reachable.has(connection.source_node_id) && reachable.has(connection.target_node_id)) {
            inDegree.set(
                connection.target_node_id,
                (inDegree.get(connection.target_node_id) || 0) + 1
            );
        }
    }

    const queue = nodes
        .map((node) => node.id)
        .filter((nodeId) => reachable.has(nodeId) && inDegree.get(nodeId) === 0);
    const order: string[] = [];
    while (queue.length > 0) {
        const current = queue.shift();
        if (!current) {
            continue;
        }
        order.push(current);

        for (const next of graph.get(current) || []) {
            if (!reachable.has(next)) {
                continue;
            }
            const nextInDegree = (inDegree.get(next) || 0) - 1;
            inDegree.set(next, nextInDegree);
            if (nextInDegree === 0) {
                queue.push(next);
            }
        }
    }

    if (order.length !== reachable.size) {
        // Nếu còn node chưa được lấy khỏi hàng đợi thì đồ thị có chu trình.
        throw new WorkflowGraphError(
            triggerNodeId
                ? "Triggered workflow branch contains a cycle"
                : "Workflow graph contains a cycle"
        );
    }

    return order;
}