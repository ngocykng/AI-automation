import { Client, type QueryResult } from "pg";
import { getRuntimeEnv } from "../runtime/runtimeEnv.js";

const pool = {
    async query<Row extends object = any>(
        text: string,
        values?: unknown[]
    ): Promise<QueryResult<Row>> {
        const runtimeEnv = getRuntimeEnv();
        const connectionString =
            runtimeEnv.HYPERDRIVE?.connectionString ??
            runtimeEnv.DATABASE_URL;

        if (typeof connectionString !== "string" || !connectionString) {
            throw new Error(
                "Database is not configured. Bind Hyperdrive as HYPERDRIVE or set DATABASE_URL."
            );
        }

        const client = new Client({ connectionString });
        await client.connect();
        try {
            return await client.query<Row>(text, values);
        } finally {
            await client.end();
        }
    },
    async end(): Promise<void> {
        // Connections are created and closed for each query.
    },
};

export default pool;