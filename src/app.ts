import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";

import { env } from "./config/env.js";

import { logger } from "./config/logger.js";

import { corsOptions } from "./config/cors.js";

import { apiRouter } from "./routes/index.js";

import {
  requestId,
} from "./middleware/request-id.js";

import {
  notFound,
} from "./middleware/not-found.js";

import {
  errorHandler,
} from "./middleware/error-handler.js";

export const app = express();

// Disable Express identification.
app.disable("x-powered-by");

// Request tracking.
app.use(requestId);

// HTTP request logging.
app.use(
  pinoHttp({
    logger,

    genReqId: (_req, res) =>
      String(res.getHeader("X-Request-ID")),
  }),
);

// Security headers.
app.use(helmet());

// Frontend communication.
app.use(cors(corsOptions));

// Request body parsing.
app.use(
  express.json({
    limit: "1mb",
  }),
);

app.use(
  express.urlencoded({
    extended: false,
    limit: "1mb",
  }),
);

// Cookie parsing for future authentication.
app.use(cookieParser());

// Basic root endpoint.
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,

    message: "UMS Backend is running successfully",

    application: env.APP_NAME,

    version: env.APP_VERSION,

    environment: env.NODE_ENV,

    health: `${env.API_PREFIX}/health`,

    readiness: `${env.API_PREFIX}/health/ready`,
  });
});

// Versioned API routes.
app.use(env.API_PREFIX, apiRouter);

// Handle invalid routes.
app.use(notFound);

// Global error handling must be last.
app.use(errorHandler);