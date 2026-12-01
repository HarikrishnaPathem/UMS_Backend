import { createClient } from "redis";

import { env } from "./env.js";
import { logger } from "./logger.js";

export type RedisStatus =
  | "connected"
  | "disconnected"
  | "disabled";

export const redis = createClient({
  url: env.REDIS_URL,

  disableOfflineQueue: true,

  socket: {
    connectTimeout: 5000,

    reconnectStrategy: (retries) => {
      if (retries > 3) {
        return new Error(
          "Redis connection retries exceeded",
        );
      }

      return Math.min(retries * 200, 2000);
    },
  },
});

redis.on("error", (error: Error) => {
  logger.error(
    { err: error },
    "Redis connection error",
  );
});

export async function connectRedis(): Promise<void> {
  if (!env.REDIS_ENABLED) {
    logger.info("Redis is disabled");
    return;
  }

  if (!redis.isOpen) {
    await redis.connect();
  }

  await redis.ping();

  logger.info("Redis connected successfully");
}

export async function checkRedis(): Promise<RedisStatus> {
  if (!env.REDIS_ENABLED) {
    return "disabled";
  }

  try {
    if (!redis.isReady) {
      return "disconnected";
    }

    await redis.ping();

    return "connected";
  } catch {
    return "disconnected";
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redis.isOpen) {
    await redis.disconnect();

    logger.info("Redis connection closed");
  }
}