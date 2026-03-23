/**
 * Hub HTTP/HTTPS server setup.
 */
import Fastify from "fastify";
import fs from "node:fs";
import type { FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import { config } from "./config.js";
import { setLogsDir } from "./logger.js";
import { registerClientRoutes } from "./routes/client.js";
import { registerWorkerRoutes } from "./routes/worker.js";
import { registerAdminRoutes } from "./routes/admin.js";

export async function buildApp(): Promise<FastifyInstance> {
  setLogsDir(config.logsDir);

  const opts: { logger?: boolean; https?: { key: Buffer; cert: Buffer } } = {
    logger: config.nodeEnv === "development",
  };
  if (config.useHttps && config.tlsKeyPath && config.tlsCertPath) {
    opts.https = {
      key: fs.readFileSync(config.tlsKeyPath),
      cert: fs.readFileSync(config.tlsCertPath),
    };
  }
  const app = Fastify(opts);

  // Allow browser apps (e.g. Vite dev server) to call the hub.
  await app.register(fastifyCors, {
    origin: true, // reflect Origin header
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  await registerClientRoutes(app);
  await registerWorkerRoutes(app);
  await registerAdminRoutes(app);

  app.setErrorHandler((err, _request, reply) => {
    if (reply.sent) return;
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    void reply.status(status).send({
      error: {
        message: err.message ?? "Internal server error",
        type: "internal_error",
      },
    });
  });

  return app;
}

export async function startServer(app: FastifyInstance): Promise<void> {
  await app.listen({ port: config.port, host: "0.0.0.0" });
  const protocol = config.useHttps ? "HTTPS" : "HTTP";
  console.log(`Hub ${protocol} listening on port ${config.port}`);
}
