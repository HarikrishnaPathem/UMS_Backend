import type { Response } from "express";
import type { ApiSuccessResponse } from "../types/api-response.js";

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = "Operation completed successfully",
  statusCode = 200,
): Response {
  const response: ApiSuccessResponse<T> = {
    success: true,
    message,
    data,
  };

  return res.status(statusCode).json(response);
}
