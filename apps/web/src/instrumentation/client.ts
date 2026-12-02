// language: TypeScript, file: apps/web/src/instrumentation/client.ts
// Client-side Sentry initialization.

export function register() {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    const { initSentry } = require("@/lib/sentry");
    initSentry();
  }
}