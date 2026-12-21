import { AsyncLocalStorage } from "node:async_hooks";

export interface WorkerRuntimeEnv {
    HYPERDRIVE?: { connectionString: string };
    DATABASE_URL?: string;
    JWT_SECRET?: string;
    GEMINI_API_KEY?: string;
    GROQ_API_KEY?: string;
    YOUTUBE_API_KEY?: string;
    GMAIL_OAUTH_CLIENT_JSON?: string;
    GMAIL_REDIRECT_URI?: string;
    PORT?: string;
    [key: string]: unknown;
}

const runtimeEnvStorage = new AsyncLocalStorage<WorkerRuntimeEnv>();

export function withRuntimeEnv<T>(
    env: WorkerRuntimeEnv,
    callback: () => T
): T {
    return runtimeEnvStorage.run(env, callback);
}

export function getRuntimeEnv(): WorkerRuntimeEnv {
    return runtimeEnvStorage.getStore() ?? process.env;
}

export function isWorkerRuntime(): boolean {
    return runtimeEnvStorage.getStore() !== undefined;
}
