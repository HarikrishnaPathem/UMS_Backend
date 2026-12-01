import type { Server } from "node:http";

import { app } from "./app.js";

import { env } from "./config/env.js";

import { logger } from "./config/logger.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  connectRedis,
  disconnectRedis,
} from "./config/redis.js";

let server: Server | undefined;

let isShuttingDown = false;

async function startServer(): Promise<void> {
  try {
    logger.info("Starting UMS Backend...");

    // Verify PostgreSQL before accepting requests.
    await connectDatabase();

    // Connect Redis if enabled.
    await connectRedis();

    server = app.listen(
      env.PORT,
      env.HOST,
      () => {
        console.log("");
        console.log(
          "==========================================",
        );
        console.log("       UMS BACKEND STARTED");
        console.log(
          "==========================================",
        );
        console.log(`Application : ${env.APP_NAME}`);
        console.log(`Version     : ${env.APP_VERSION}`);
        console.log(`Environment : ${env.NODE_ENV}`);
        console.log(`Node.js     : ${process.version}`);
        console.log("PostgreSQL  : Connected");
        console.log(
          `Redis       : ${
            env.REDIS_ENABLED
              ? "Connected"
              : "Disabled"
          }`,
        );
        console.log(
          `Server      : http://${env.HOST}:${env.PORT}`,
        );
        console.log(
          `Health      : http://${env.HOST}:${env.PORT}${env.API_PREFIX}/health`,
        );
        console.log(
          "==========================================",
        );
        console.log("");
      },
    );

    server.on("error", (error) => {
      logger.fatal(
        { err: error },
        "HTTP server error",
      );

      void shutdown("SERVER_ERROR", 1);
    });
  } catch (error) {
    logger.fatal(
      { err: error },
      "Failed to start UMS Backend",
    );

    await shutdown("STARTUP_ERROR", 1);
  }
}

async function shutdown(
  signal: string,
  exitCode = 0,
): Promise<void> {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info(
    { signal },
    "Shutting down UMS Backend",
  );

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 10000);

  timeout.unref();

  try {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => {
          if (error) {
            reject(error);

            return;
          }

          resolve();
        });
      });
    }

    await disconnectRedis();

    await disconnectDatabase();

    clearTimeout(timeout);

    logger.info("Backend shutdown completed");

    process.exit(exitCode);
  } catch (error) {
    logger.error(
      { err: error },
      "Shutdown failed",
    );

    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

void startServer();