import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cropApi } from '@/services/endpoints';
import { useFarmStore } from '@/store/useFarmStore';

/**
 * What is growing on each plot right now.
 *
 * One call for the whole farm rather than one per field: the field chips are
 * the first thing on the home screen, and a request per plot would stagger
 * their labels in as each landed.
 *
 * Shared because the home screen and Sahayak's quick-ask both need it. They
 * had the same query written twice — react-query deduped the request, so it
 * cost nothing, but two copies of a key drift apart the moment one is
 * changed.
 */
export function useActiveCrops() {
  const activeFarmId = useFarmStore((s) => s.activeFarmId);

  const query = useQuery({
    queryKey: ['crops', 'active'],
    queryFn: () => cropApi.list({ status: 'active' }),
    enabled: Boolean(activeFarmId),
    staleTime: 1000 * 60 * 5,
  });

  /** Crop name per field id. The first crop wins where a plot has several. */
  const byField = useMemo(() => {
    const map: Record<string, string> = {};
    for (const crop of query.data ?? []) {
      if (crop.fieldId && !map[crop.fieldId]) map[crop.fieldId] = crop.name;
    }
    return map;
  }, [query.data]);

  return { ...query, byField };
}
