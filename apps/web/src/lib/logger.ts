// language: TypeScript, file: apps/web/src/lib/logger.ts
// Structured logging with pino. Redacts tokens, cookies, and PII.

import pino from "pino";

const isDevelopment = process.env.NODE_ENV === "development";

const redactPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['set-cookie']",
  "res.headers['set-cookie']",
  "req.body.token",
  "req.body.password",
  "req.body.refreshToken",
  "req.body.secret",
  "req.body.apiKey",
  "req.body.api_key",
  "*.token",
  "*.password",
  "*.secret",
  "*.apiKey",
  "*.api_key",
];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isDevelopment ? "debug" : "info"),
  transport: isDevelopment
    ? {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname" },
      }
    : undefined,
  redact: { paths: redactPaths, censor: "[redacted]" },
  base: { service: "watched-web" },
});

export function createRequestLogger(requestId: string) {
  return logger.child({ requestId });
}

export function logError(err: Error, context: Record<string, unknown> = {}) {
  logger.error({ err, ...context }, err.message);
}

export function logInfo(message: string, context: Record<string, unknown> = {}) {
  logger.info(context, message);
}

export function logWarn(message: string, context: Record<string, unknown> = {}) {
  logger.warn(context, message);
}