"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads one resource for a hook: cancels superseded requests, ignores stale
 * responses, and exposes retry. `load` must be stable (wrap it in
 * `useCallback`); changing it reloads. Pass `null` to stay idle.
 */
export function useAsyncResource<T>(
  load: ((signal: AbortSignal) => Promise<T>) | null,
  fallbackError: string,
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(load !== null);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (!load) return;
    const current = ++generation.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const next = await load(controller.signal);
      if (current === generation.current) setData(next);
    } catch (cause) {
      if (current === generation.current && !controller.signal.aborted)
        setError(cause instanceof Error && cause.message ? cause.message : fallbackError);
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [load, fallbackError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
      generation.current += 1;
      abortRef.current?.abort();
    };
  }, [refresh]);

  return { data, setData, loading, error, refresh };
}
