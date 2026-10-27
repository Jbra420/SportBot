"use client";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { api } from "@/services/api";

export function useApi<T>(path: string | null, schema: z.ZodType<T>) {
  const [state, setState] = useState<{
    data: T | null;
    error: string | null;
    key: string;
  }>({ data: null, error: null, key: "" });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  const key = `${path}:${revision}`;
  useEffect(() => {
    let active = true;
    if (!path) return;
    api(path, schema)
      .then((data) => {
        if (active) setState({ data, error: null, key });
      })
      .catch((error) => {
        if (active) setState({ data: null, error: error.message, key });
      });
    return () => {
      active = false;
    };
  }, [path, schema, revision, key]);
  return state.key === key
    ? { ...state, loading: false, reload }
    : { data: null, error: null, loading: !!path, reload };
}
