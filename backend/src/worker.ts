/// <reference types="@cloudflare/workers-types" />
import { httpServerHandler } from "cloudflare:node";
import { app } from "./app.js";
import { withRuntimeEnv, type WorkerRuntimeEnv } from "./runtime/runtimeEnv.js";
import { runDueScheduleWorkflows } from "./services/scheduleWorker.js";

interface Env extends WorkerRuntimeEnv {
    HYPERDRIVE: { connectionString: string };
}

type WorkerRequest = Parameters<
    NonNullable<ExportedHandler<Env>["fetch"]>
>[0];

app.listen(3000);
const expressHandler = httpServerHandler({ port: 3000 });

export default {
    fetch(request: WorkerRequest, env: Env, ctx: ExecutionContext) {
        if (!expressHandler.fetch) {
            throw new Error("Cloudflare Express HTTP handler is unavailable.");
        }
        return withRuntimeEnv(env, () =>
            expressHandler.fetch!(request, env, ctx)
        );
    },
    scheduled(
        controller: ScheduledController,
        env: Env,
        _ctx: ExecutionContext
    ) {
        return withRuntimeEnv(env, () =>
            runDueScheduleWorkflows(controller.scheduledTime)
        );
    },
} satisfies ExportedHandler<Env>;
