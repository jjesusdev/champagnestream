// language: TypeScript, file: packages/player/src/hooks.ts
"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Debounced progress reporter. Players fire `timeupdate` ~4x/s; writing every
 * tick to Postgres is a self-inflicted load test. This collapses writes to one
 * per `intervalMs` while always flushing the final position on unmount.
 */
export function useProgressReporter(
  write: (currentTime: number, duration: number) => void,
  intervalMs = 10_000
) {
  const lastSent = useRef(0);
  const pending = useRef<{ currentTime: number; duration: number } | null>(null);
  const writeRef = useRef(write);
  writeRef.current = write;

  const flush = useCallback(() => {
    const value = pending.current;
    if (!value) return;
    pending.current = null;
    lastSent.current = Date.now();
    writeRef.current(value.currentTime, value.duration);
  }, []);

  const report = useCallback(
    (currentTime: number, duration: number) => {
      pending.current = { currentTime, duration };
      if (Date.now() - lastSent.current >= intervalMs) flush();
    },
    [flush, intervalMs]
  );

  useEffect(() => {
    const id = window.setInterval(flush, intervalMs);
    const onHide = () => flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      flush();
    };
  }, [flush, intervalMs]);

  return report;
}
