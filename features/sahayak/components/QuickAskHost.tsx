import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useActiveCrops } from '@/hooks/useActiveCrops';
import { useSoilHealth } from '@/hooks/useSoilHealth';
import { useWeather } from '@/hooks/useWeather';
import { useNdvi } from '@/hooks/useSatellite';
import { vigourState } from '@/features/insight/cardState';
import { useFarmStore } from '@/store/useFarmStore';
import { QuickAskSheet } from './QuickAskSheet';
import { quickAsk } from '../quickAsk';
import { useQuickAskStore } from '../useQuickAskStore';

/**
 * Mounts the quick-ask sheet once, above the tabs.
 *
 * It reads the same field the screens read, so the questions it offers match
 * whatever the farmer is looking at without any screen having to pass them
 * down. Every query here is already in flight for the dashboard, so this
 * costs a cache read rather than a request.
 */
export function QuickAskHost() {
  const router = useRouter();
  const open = useQuickAskStore((s) => s.open);
  const hide = useQuickAskStore((s) => s.hide);

  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const activeFarmId = useFarmStore((s) => s.activeFarmId);
  const { data: fields } = useFarmFields();
  const { levels } = useSoilHealth();
  const { waterDeficitMm } = useWeather(activeFarmId, activeFieldId);
  const ndvi = useNdvi();

  const { data: crops } = useActiveCrops();

  const field = fields?.find((f) => f.id === activeFieldId) ?? null;
  const crop = crops?.find((c) => c.fieldId === activeFieldId)?.name ?? null;

  const vigour = vigourState({
    hasField: Boolean(activeFieldId),
    isLoading: ndvi.isLoading,
    available: ndvi.available,
    latest: ndvi.latest,
    change: ndvi.change,
  });

  const ask = useMemo(
    () =>
      quickAsk({
        fieldName: field?.name ?? null,
        cropName: crop,
        areaAcres: field?.areaAcres ?? null,
        vigourChangePct: vigour.changePercent,
        nitrogen: levels.nitrogen,
        waterDeficitMm,
      }),
    [field, crop, vigour.changePercent, levels.nitrogen, waterDeficitMm],
  );

  return (
    <QuickAskSheet
      visible={open}
      contextLine={ask.contextLine}
      fieldName={field?.name ?? null}
      cropName={crop}
      suggestions={ask.suggestions}
      onAsk={(question) => {
        hide();
        router.push({ pathname: '/sahayak', params: { q: question } } as never);
      }}
      onExpand={() => {
        hide();
        router.push('/sahayak' as never);
      }}
      onClose={hide}
    />
  );
}
