import { useCallback, useEffect, useRef, useState } from 'react';
import { toApiError } from '../api/client';

export function usePolling(fetcher, { intervalMs = 4000, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [isReconnecting, setIsReconnecting] = useState(false);

  const fetcherRef = useRef(fetcher);
  const runRef = useRef(null);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    let timer = null;
    let controller = null;

    const run = async () => {
      clearTimeout(timer);
      controller?.abort();
      const current = new AbortController();
      controller = current;

      try {
        const result = await fetcherRef.current(current.signal);
        if (!active || current.signal.aborted) return;
        setData(result);
        setError(null);
        setIsReconnecting(false);
      } catch (e) {
        if (!active || current.signal.aborted) return;
        const apiError = toApiError(e);
        setError(apiError);
        setIsReconnecting(apiError.status === 0 || apiError.status >= 500);
      } finally {
        if (active && !current.signal.aborted) {
          setIsLoading(false);
          timer = setTimeout(run, intervalMs);
        }
      }
    };

    runRef.current = run;
    run();

    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [enabled, intervalMs]);

  const refetch = useCallback(() => runRef.current?.(), []);

  return { data, error, isLoading, isReconnecting, refetch };
}
