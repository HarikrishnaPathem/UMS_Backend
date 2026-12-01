import { Router } from "express";

import { healthRouter } from "./health.routes.js";

import { db } from "../database/client.js";

import {
  systemSettings,
} from "../database/schema/index.js";

import { env } from "../config/env.js";

import {
  sendSuccess,
} from "../shared/responses/api-response.js";


import { authRouter } from "../platform/auth/auth.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);

apiRouter.get("/", (_req, res) => {
  sendSuccess(
    res,
    {
      name: env.APP_NAME,
      version: env.APP_VERSION,
      environment: env.NODE_ENV,
    },
    "Welcome to UMS Backend API",
  );
});

// Development-only endpoint to verify database reads.
if (env.NODE_ENV === "development") {
  apiRouter.get(
    "/system/settings",
    async (_req, res) => {
      const settings = await db
        .select()
        .from(systemSettings)
        .orderBy(systemSettings.key);

      sendSuccess(
        res,
        settings,
        "System settings retrieved successfully",
      );
    },
  );
}


apiRouter.use("/auth", authRouter);