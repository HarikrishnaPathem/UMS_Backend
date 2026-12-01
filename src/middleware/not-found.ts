import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { AppError } from "../shared/errors/app-error.js";

export function notFound(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `Cannot ${req.method} ${req.path}`,
    ),
  );
}