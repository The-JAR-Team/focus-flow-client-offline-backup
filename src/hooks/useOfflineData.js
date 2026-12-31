import { useCallback, useEffect, useState } from 'react';
import { db } from '../services/localDb';

/**
 * Load something from the offline services, and load it again whenever one of
 * the `watch`ed stores changes. Pass a stable `load` and a space separated
 * `watch` string.
 */
export default function useOfflineData(load, watch = '') {
  const [state, setState] = useState({ data: null, error: null, isLoading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const run = async () => {
      try {
        const data = await load();
        if (isCurrent) setState({ data, error: null, isLoading: false });
      } catch (error) {
        console.error(error);
        if (isCurrent) setState({ data: null, error, isLoading: false });
      }
    };
    setState((previous) => ({ ...previous, isLoading: true }));
    run();
    const stores = watch.split(' ').filter(Boolean);
    const unsubscribe = db.subscribe((name) => {
      if (stores.length && (name === null || stores.includes(name))) run();
    });
    return () => {
      isCurrent = false;
      unsubscribe();
    };
  }, [load, watch, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
