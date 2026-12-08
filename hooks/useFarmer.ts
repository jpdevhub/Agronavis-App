import { Alert } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FarmerProfile, UpdateFarmerPayload } from '@agronavis/shared-types';
import { farmerApi } from '@/services/endpoints';
import { useAuthStore } from '@/store/useAuthStore';

export type { FarmerProfile };

export function useFarmer() {
  const user = useAuthStore((s) => s.user);

  return useQuery({
    queryKey: ['farmer', user?.id],
    queryFn: farmerApi.me,
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5,
  });
}

export function useUpdateFarmer() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  return useMutation({
    mutationFn: (payload: UpdateFarmerPayload) => farmerApi.update(payload),
    onSuccess: (profile) => {
      queryClient.setQueryData(['farmer', user?.id], profile);
    },
    /*
     * Say when it did not save.
     *
     * Every caller fired this and walked away, so a rejected change — the API
     * refusing a language it did not know, a dropped connection — left the
     * farmer looking at their new choice with the old one still on the
     * server, and nothing on screen to say so.
     */
    onError: (error) => {
      Alert.alert(
        'Not saved',
        error instanceof Error && error.message
          ? error.message
          : 'That change could not be saved. Check your connection and try again.',
      );
    },
  });
}
