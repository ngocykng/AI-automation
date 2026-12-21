import assert from "node:assert/strict";
import test from "node:test";
import { topologicalSort, WorkflowGraphError } from "./topologicalSort.js";

const nodes = (...ids: string[]) => ids.map((id) => ({ id }));
const edge = (source: string, target: string) => ({
    source_node_id: source,
    target_node_id: target,
});

test("sorts only the branch reachable from the selected manual trigger", () => {
    const result = topologicalSort(
        nodes("trigger", "http", "ai", "unrelated"),
        [edge("trigger", "http"), edge("http", "ai")],
        "trigger"
    );

    assert.deepEqual(result, ["trigger", "http", "ai"]);
});

test("waits for all connected parents before adding a merge node", () => {
    const result = topologicalSort(
        nodes("trigger", "left", "right", "merge"),
        [
            edge("trigger", "left"),
            edge("trigger", "right"),
            edge("left", "merge"),
            edge("right", "merge"),
        ],
        "trigger"
    );

    assert.deepEqual(result, ["trigger", "left", "right", "merge"]);
});

test("rejects a cycle in the triggered branch", () => {
    assert.throws(
        () => topologicalSort(
            nodes("trigger", "a", "b"),
            [edge("trigger", "a"), edge("a", "b"), edge("b", "a")],
            "trigger"
        ),
        WorkflowGraphError
    );
});

test("rejects an incoming edge to the manual trigger", () => {
    assert.throws(
        () => topologicalSort(
            nodes("trigger", "upstream"),
            [edge("upstream", "trigger")],
            "trigger"
        ),
        /cannot have incoming connections/i
    );
});

test("does not fail when a disconnected branch contains a cycle", () => {
    const result = topologicalSort(
        nodes("trigger", "triggered", "unrelated-a", "unrelated-b"),
        [
            edge("trigger", "triggered"),
            edge("unrelated-a", "unrelated-b"),
            edge("unrelated-b", "unrelated-a"),
        ],
        "trigger"
    );

    assert.deepEqual(result, ["trigger", "triggered"]);
});

test("sorts every node when no trigger is selected", () => {
    const result = topologicalSort(
        nodes("root-a", "child-a", "root-b"),
        [edge("root-a", "child-a")]
    );

    assert.deepEqual(result, ["root-a", "root-b", "child-a"]);
});

test("rejects a cycle when sorting the entire workflow", () => {
    assert.throws(
        () => topologicalSort(
            nodes("root", "a", "b"),
            [edge("root", "a"), edge("a", "b"), edge("b", "a")]
        ),
        /Workflow graph contains a cycle/
    );
});
