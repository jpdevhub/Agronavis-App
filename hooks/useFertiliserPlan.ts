import { useQuery } from '@tanstack/react-query';
import type { Crop, FertiliserPlan } from '@agronavis/shared-types';
import { cropApi, recommendApi } from '@/services/endpoints';

/**
 * What to buy for the crop actually in the ground.
 *
 * The plan was already computed — the scheme publishes what each crop needs,
 * the soil card says what the district holds, and the arithmetic runs on the
 * server for every crop in the ranking. It was only ever shown while choosing
 * a crop, though, so a farmer who had already sown had no way back to it. The
 * question "how much urea do I buy" arrives weeks after the decision it was
 * attached to.
 *
 * Joined on the crop name, which is what the ranking is keyed by: the scheme
 * lists rice twelve times, once per duration and irrigation, and there is one
 * fertiliser profile behind all of them. The name is also what the app stores
 * when a crop is added, so the two line up without a second lookup.
 */
export interface FieldFertiliser {
  crop: Crop;
  plan: FertiliserPlan;
  areaAcres: number;
  /** The field's own name, for a farm with several. */
  fieldName: string;
  /** The field the crop is on, which keys the schedule. */
  fieldId: string;
  /** When it went in. Without it there is no schedule to build. */
  sownOn: Date | null;
}

export function useFertiliserPlan(fieldId: string | null) {
  const crops = useQuery({
    queryKey: ['crops', { fieldId, status: 'active' }],
    queryFn: () => cropApi.list({ fieldId: fieldId!, status: 'active' }),
    enabled: !!fieldId,
  });

  const report = useQuery({
    queryKey: ['recommend', 'field', fieldId],
    queryFn: () => recommendApi.forField(fieldId!),
    enabled: !!fieldId,
    staleTime: 1000 * 60 * 60,
  });

  const growing = crops.data?.[0] ?? null;
  const suggestion = growing
    ? (report.data?.suggestions.find(
        (s) => s.crop.toLowerCase() === growing.name.toLowerCase(),
      ) ?? null)
    : null;

  const data: FieldFertiliser | null =
    growing && suggestion && report.data
      ? {
          crop: growing,
          plan: suggestion.fertiliser,
          areaAcres: report.data.areaAcres,
          fieldName: report.data.fieldName,
          fieldId: report.data.fieldId,
          sownOn: growing.sownDate ? new Date(growing.sownDate) : null,
        }
      : null;

  return {
    data,
    /** A crop is growing but the scheme has no profile for it. */
    unprofiled: Boolean(growing && !suggestion && report.isSuccess),
    isLoading: crops.isLoading || report.isLoading,
    isError: crops.isError || report.isError,
    refetch: () => {
      void crops.refetch();
      void report.refetch();
    },
  };
}
