import { Router } from "express";

import { env } from "../config/env.js";

import {
  checkDatabase,
} from "../config/database.js";

import {
  checkRedis,
} from "../config/redis.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.status(200).json({
    success: true,

    message: "UMS Backend is running successfully",

    data: {
      application: env.APP_NAME,
      version: env.APP_VERSION,
      environment: env.NODE_ENV,
      nodeVersion: process.version,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

healthRouter.get("/ready", async (_req, res) => {
  const [databaseConnected, redisStatus] =
    await Promise.all([
      checkDatabase(),
      checkRedis(),
    ]);

  const isHealthy =
    databaseConnected &&
    redisStatus !== "disconnected";

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,

    message: isHealthy
      ? "All required services are operational"
      : "One or more required services are unavailable",

    data: {
      server: "running",

      database: databaseConnected
        ? "connected"
        : "disconnected",

      redis: redisStatus,

      timestamp: new Date().toISOString(),
    },
  });
});