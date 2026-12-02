// language: TypeScript, file: apps/web/src/instrumentation/server.ts
// Server-side Sentry initialization.

export function register() {
  if (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) {
    const { initSentry } = require("@/lib/sentry");
    initSentry();
  }
}