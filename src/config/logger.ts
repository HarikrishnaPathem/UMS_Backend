import { pino } from "pino";

import { env } from "./env.js";

export const logger = pino({
  name: env.APP_NAME,

  level: env.LOG_LEVEL,

  timestamp: pino.stdTimeFunctions.isoTime,

  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "password",
      "otp",
      "token",
      "accessToken",
      "refreshToken",
      "sessionToken",
      "req.body.password",
      "req.body.otp",
      "req.body.token",
    ],

    censor: "[REDACTED]",
  },
});