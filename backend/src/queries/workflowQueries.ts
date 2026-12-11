import pool from "../database/connection.js";

let ensureWorkflowOwnershipPromise: Promise<void> | null = null;

const ensureWorkflowOwnershipSchema = async () => {
  if (!ensureWorkflowOwnershipPromise) {
    ensureWorkflowOwnershipPromise = pool
      .query(`
        DO $$
        DECLARE
          user_id_type text;
        BEGIN
          SELECT format_type(atttypid, atttypmod)
          INTO user_id_type
          FROM pg_attribute
          WHERE attrelid = 'users'::regclass
            AND attname = 'id'
            AND NOT attisdropped;

          IF user_id_type IS NULL THEN
            RAISE EXCEPTION 'Could not determine users.id type';
          END IF;

          EXECUTE format(
            'ALTER TABLE workflows ADD COLUMN IF NOT EXISTS user_id %s',
            user_id_type
          );

          IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conrelid = 'workflows'::regclass
              AND conname = 'workflows_user_id_fkey'
          ) THEN
            ALTER TABLE workflows
              ADD CONSTRAINT workflows_user_id_fkey
              FOREIGN KEY (user_id) REFERENCES users(id);
          END IF;
        END
        $$;
      `)
      .then(() => undefined)
      .catch((error) => {
        ensureWorkflowOwnershipPromise = null;
        throw error;
      });
  }

  await ensureWorkflowOwnershipPromise;
};

export const createWorkflowQuery = async (
  id: string,
  name: string,
  description: string,
  userId: string
) => {
  await ensureWorkflowOwnershipSchema();

  const query = `
    INSERT INTO workflows(
      id,
      name,
      description,
      user_id
    )
    VALUES($1, $2, $3, $4)
    RETURNING *
  `;

  const values = [
    id,
    name,
    description,
    userId
  ];

  const result =
    await pool.query(query, values);

  return result.rows[0];
};
export const getWorkflowsQuery =
  async (userId: string) => {
    await ensureWorkflowOwnershipSchema();

    const query = `
      SELECT *
      FROM workflows
      WHERE user_id = $1
      ORDER BY created_at DESC
    `;

    const result =
      await pool.query(query, [userId]);

    return result.rows;

  };
export const getWorkflowGraphQuery = async (workflowId: string) => {
  const workflowQuery = `
    SELECT * FROM workflows
    WHERE id = $1
  `;
  const workflowResult = await pool.query(workflowQuery, [workflowId]);

  const nodesQuery = `
    SELECT * FROM nodes
    WHERE workflow_id = $1
  `;
  const nodesResult = await pool.query(nodesQuery, [workflowId]);

  const connectionsQuery = `
    SELECT * FROM connections
    WHERE workflow_id = $1
  `;
  const connectionsResult = await pool.query(connectionsQuery, [workflowId]);

  return {
    workflow: workflowResult.rows[0],
    nodes: nodesResult.rows,
    connections: connectionsResult.rows
  };
};
export const connectNodes = async (
  sourceId: string,
  targetId: string
) => {
  const query = `
    UPDATE nodes
    SET next_node_id = $1
    WHERE id = $2
  `;
  await pool.query(query, [targetId, sourceId]);
};
export const getWorkflowByIdQuery = async (id: string) => {
  const query = `
    SELECT *
    FROM workflows
    WHERE id = $1
  `;
  const result = await pool.query(query, [id]);
  return result.rows[0]; // chỉ trả object
};
import { v4 as uuidv4 } from "uuid";

export const workflowRun = async (
  workflowId: string,
  status: string
) => {

  const query = `
    INSERT INTO workflow_runs(
        id,
        workflow_id,
        status,
        started_at
    )
    VALUES(
        $1,
        $2,
        $3,
        NOW()
    )
    RETURNING *
    `;

  const values = [
    uuidv4(),
    workflowId,
    status
  ];

  const result =
    await pool.query(query, values);

  return result.rows[0];
};
export const getworkflowRun = async (
  workflowId: string
) => {
  const query =
    `
    SELECT *
    FROM workflow_runs
    Where workflow_id = $1
    ORDER BY started_at DESC
  `;
  const result = await pool.query(
    query,
    [workflowId]
  );
  return result.rows;
}
export const createWorkflowRunQuery = async (
  id: string,
  workflowId: string
) => {

  const query = `
        INSERT INTO workflow_runs(
            id,
            workflow_id,
            status
        )
        VALUES($1,$2,'running')
        RETURNING *
    `;

  const result =
    await pool.query(
      query,
      [id, workflowId]
    );

  return result.rows[0];
};
export const finishWorkflowRunQuery =
  async (
    runId: string,
    status: string
  ) => {

    const query = `
        UPDATE workflow_runs
        SET
            status = $2,
            finished_at = NOW()
        WHERE id = $1
        RETURNING *
    `;

    const result =
      await pool.query(
        query,
        [runId, status]
      );

    return result.rows[0];
  };