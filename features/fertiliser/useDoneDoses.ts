import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Which doses the farmer has already spread.
 *
 * On the phone rather than the server. A dose is marked off standing in a
 * field, often with no signal, and the answer has to survive being closed
 * and reopened on the walk home. Nothing else reads it, so there is nothing
 * to reconcile.
 */
const KEY = 'agronavis.fertiliser.done';

export function useDoneDoses() {
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (alive && Array.isArray(parsed)) {
          setDone(parsed.filter((v): v is string => typeof v === 'string'));
        }
      } catch {
        // A corrupt entry is not worth a failed screen: start from nothing.
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback((id: string) => {
    setDone((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : [...current, id];
      // Written behind the state change: the tick should not wait on storage.
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return { done, toggle, ready };
}
