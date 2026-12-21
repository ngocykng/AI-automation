import { topologicalSort } from "./topologicalSort.js";
import { runNode } from "./runnode.js";
import { createNodeRun } from "./nodeRunService.js";
import { createWorkflowRun } from "./workflowService.js";
export interface ExecutionContext {
  outputs: Record<string, any>;

  logs: {
    nodeId: string;
    status: string;
    error?: string;
  }[];
}

export async function executeWorkflow(
  workflowId: string,
  workflowInput: any,
  nodes: any[],
  connections: any[],
  triggerNodeId?: string,
  userId?: string
) {
  // Có triggerId thì chỉ cho phép bắt đầu từ trigger hợp lệ;
  // bỏ trống triggerId là chế độ chạy toàn bộ workflow.
  if (triggerNodeId) {
    const triggerNode = nodes.find(
      (node) => String(node.id) === triggerNodeId
    );
    if (
      triggerNode?.type !== "manual_trigger" &&
      triggerNode?.type !== "schedule_trigger"
    ) {
      throw new Error("Selected node is not a workflow trigger");
    }
  }

  // Sắp xếp trước khi tạo run để đồ thị sai hoặc có chu trình không
  // tạo bản ghi chạy bị bỏ dở trong cơ sở dữ liệu.
  const order = topologicalSort(
    nodes.map((node) => ({ ...node, id: String(node.id) })),
    connections.map((connection) => ({
      source_node_id: String(connection.source_node_id),
      target_node_id: String(connection.target_node_id)
    })),
    triggerNodeId
  );

  // Validate the selected graph before creating a run record.
  const run = await createWorkflowRun(workflowId);
  const runId: string = run.id;
  const context: ExecutionContext = {
    outputs: {},
    logs: []
  };
  const executedNodeIds = new Set(order);

  const results: {
    nodeId: string;
    output: any;
  }[] = [];

  for (const nodeId of order) {

    const node = nodes.find(
      (n) => String(n.id) === nodeId
    );

    if (!node) continue;

    // Chỉ lấy node cha nằm trong luồng đang chạy; các nhánh ngoài luồng
    // không được dùng làm input cho node hiện tại.
    const parents = connections.filter(
      (c) =>
        String(c.target_node_id) === nodeId &&
        executedNodeIds.has(String(c.source_node_id))
    );

    let input: any;

    // Node đầu luồng nhận input ban đầu; node còn lại nhận output từ cha.
    if (parents.length === 0) {

      input = workflowInput;

    }
    // 1 node cha
    else if (parents.length === 1) {

      input =
        context.outputs[String(parents[0].source_node_id)];

    }
    // Nhiều node cha
    else {

      input = parents.map(
        p =>
          context.outputs[String(p.source_node_id)]
      );

    }

    let output: any;

    try {

      output = await runNode(
        node,
        input,
        runId,
        userId
      );
      await createNodeRun(
        runId,
        node.id,
        output,
        "success"
      );


      context.outputs[nodeId] =
        output;

      context.logs.push({
        nodeId,
        status: "success"
      });

    } catch (error: any) {

      context.logs.push({
        nodeId,
        status: "failed",
        error: error.message
      });

      throw error;
    }

    results.push({
      nodeId,
      output
    });
  }

  return {
    results,
    logs: context.logs,
    outputs: context.outputs
  };
}