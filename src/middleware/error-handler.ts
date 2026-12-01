import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { ZodError } from "zod";

import { AppError } from "../shared/errors/app-error.js";

import { logger } from "../config/logger.js";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);

    return;
  }

  const requestId = res.locals.requestId;

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,

      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },

      requestId,
    });

    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,

      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: error.flatten(),
      },

      requestId,
    });

    return;
  }

  if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    res.status(400).json({
      success: false,

      error: {
        code: "INVALID_JSON",
        message: "Invalid JSON request body",
      },

      requestId,
    });

    return;
  }

  logger.error(
    {
      err: error,
      requestId,
    },
    "Unhandled application error",
  );

  res.status(500).json({
    success: false,

    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Something went wrong",
    },

    requestId,
  });
}