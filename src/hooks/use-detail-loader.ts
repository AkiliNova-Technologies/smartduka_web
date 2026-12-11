"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbortError } from "@/lib/api-request";

type DetailState<T> = { id: string | null; data: T | null; loading: boolean; error: string | null };

/**
 * On-demand detail for a record opened from a list, usually into a sheet.
 * Opening another record aborts the previous request, and only the latest
 * request may set state, so a slow earlier response can never replace the
 * record the user picked last. `load` must be stable.
 */
export function useDetailLoader<T>(
  load: (id: string, signal: AbortSignal) => Promise<T>,
  fallbackError: string,
) {
  const [state, setState] = useState<DetailState<T>>({ id: null, data: null, loading: false, error: null });
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    generation.current += 1;
    controller.current?.abort();
    controller.current = null;
  }, []);

  const open = useCallback(async (id: string) => {
    cancel();
    const current = generation.current;
    const request = new AbortController();
    controller.current = request;
    setState({ id, data: null, loading: true, error: null });
    try {
      const data = await load(id, request.signal);
      if (current === generation.current) setState({ id, data, loading: false, error: null });
    } catch (cause) {
      if (current !== generation.current || isAbortError(cause) || request.signal.aborted) return;
      setState({ id, data: null, loading: false, error: cause instanceof Error && cause.message ? cause.message : fallbackError });
    }
  }, [cancel, load, fallbackError]);

  const close = useCallback(() => {
    cancel();
    setState({ id: null, data: null, loading: false, error: null });
  }, [cancel]);

  const retry = useCallback(() => (state.id ? open(state.id) : Promise.resolve()), [open, state.id]);

  useEffect(() => cancel, [cancel]);

  return {
    /** The record being shown or loaded; `null` when nothing is open. */
    id: state.id,
    data: state.data,
    loading: state.loading,
    error: state.error,
    isOpen: state.id !== null,
    open,
    close,
    retry,
  };
}
