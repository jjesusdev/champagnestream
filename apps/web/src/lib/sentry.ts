// language: TypeScript, file: apps/web/src/lib/sentry.ts
// Sentry initialization with PII scrubbing and custom tags.

import * as Sentry from "@sentry/nextjs";

export function initSentry() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    console.warn("[Sentry] DSN not configured. Skipping initialization.");
    return;
  }

  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    profilesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    debug: process.env.NODE_ENV === "development",

    // Redact sensitive data
    beforeSend(event, hint) {
      // Remove auth tokens, cookies, and PII
      if (event.request) {
        if (event.request.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
          delete event.request.headers["set-cookie"];
        }
        if (event.request.cookies) {
          event.request.cookies = {};
        }
        // Redact body fields
        if (event.request.data && typeof event.request.data === "object") {
          const redacted = { ...event.request.data };
          for (const key of Object.keys(redacted)) {
            if (/token|password|secret|api.?key|credit.?card|ssn/i.test(key)) {
              redacted[key] = "[redacted]";
            }
          }
          event.request.data = redacted;
        }
      }

      // Redact exception values that might contain tokens
      if (event.exception?.values) {
        for (const value of event.exception.values) {
          if (value.stacktrace?.frames) {
            for (const frame of value.stacktrace.frames) {
              if (frame.vars) {
                for (const varKey of Object.keys(frame.vars)) {
                  if (/token|password|secret|api.?key/i.test(varKey)) {
                    frame.vars[varKey] = "[redacted]";
                  }
                }
              }
            }
          }
        }
      }

      return event;
    },

    // Filter out noise
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "Non-Error promise rejection captured",
      "Network request failed",
      "Failed to fetch",
    ],

    // Custom tags for filtering
    initialScope: {
      tags: {
        service: "watched-web",
        component: "frontend",
      },
    },
  });
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  Sentry.captureException(error, { extra: context });
}

export function captureMessage(message: string, level: Sentry.SeverityLevel = "info", context?: Record<string, unknown>) {
  Sentry.captureMessage(message, { level, extra: context });
}

export function setUserContext(user: { id: string; email?: string; role?: string } | null) {
  if (user) {
    Sentry.setUser({ id: user.id, email: user.email, role: user.role });
  } else {
    Sentry.setUser(null);
  }
}

export function addBreadcrumb(breadcrumb: Sentry.Breadcrumb) {
  Sentry.addBreadcrumb(breadcrumb);
}