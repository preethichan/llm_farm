/**
 * Worker agent – register with hub, long-poll for jobs, run LLM, submit responses.
 *
 * For your llama.cpp server: set LLM_BASE_URL to the API base (e.g. http://localhost:8080).
 * The browser URL with #/chat/... is the web UI; the worker talks to the API at the base URL.
 */
import { loadConfig } from "./config.js";
import { setLogsDir } from "./logger.js";
import { logRequest, logResponse, logError } from "./logger.js";
import * as hub from "./hubClient.js";
import { createBackend } from "./backends/index.js";

async function main(): Promise<void> {
  const config = loadConfig();
  setLogsDir(config.logsDir);

  console.log(`Worker ${config.workerId} starting (${config.llmBackend} @ ${config.llmBaseUrl})`);

  await hub.register(config);
  console.log("Registered with hub");

  const runLlm = createBackend(config);

  while (true) {
    let job;
    try {
      job = await hub.poll(config);
    } catch (err) {
      logError("Hub poll failed", err);
      console.error("Poll error:", err);
      await sleep(5000);
      continue;
    }

    if (!job) {
      await sleep(1000);
      continue;
    }

    const start = Date.now();
    logRequest(job.requestId, job.model, config.workerId);

    try {
      const result = await runLlm(job);
      await hub.submitResponse(config, {
        request_id: job.requestId,
        worker_id: config.workerId,
        output: result.output,
        error: result.error,
        metrics: result.metrics,
      });
      const latencyMs = Date.now() - start;
      logResponse(job.requestId, config.workerId, latencyMs, !result.error);
      if (result.error) {
        console.error(`Job ${job.requestId} error:`, result.error);
      }
    } catch (err) {
      logError(`Job ${job.requestId} failed`, err);
      logResponse(job.requestId, config.workerId, Date.now() - start, false);
      try {
        await hub.submitResponse(config, {
          request_id: job.requestId,
          worker_id: config.workerId,
          error: err instanceof Error ? err.message : String(err),
        });
      } catch (e) {
        logError("Failed to submit error response to hub", e);
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
