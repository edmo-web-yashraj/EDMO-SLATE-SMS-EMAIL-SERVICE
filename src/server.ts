import { createServer } from "node:http";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { HttpSlateClient } from "./slate-client.js";

try {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const slateClient = new HttpSlateClient(config.slate, logger);
  const app = createApp(config, slateClient, logger);
  const server = createServer(app);

  server.listen(config.port, config.host, () => {
    logger.info(
      { host: config.host, port: config.port, environment: config.nodeEnv },
      "Slate messaging integration service started"
    );
  });

  const shutdown = (signal: NodeJS.Signals) => {
    logger.info({ signal }, "Shutting down");
    server.close((error) => {
      if (error) {
        logger.error({ error }, "Graceful shutdown failed");
        process.exitCode = 1;
      }
    });

    setTimeout(() => {
      logger.error("Shutdown deadline exceeded");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
