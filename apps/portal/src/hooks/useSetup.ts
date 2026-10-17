import { useMutation, useQuery } from '@tanstack/react-query';
import {
  setupService,
  InitializeTenantInput,
  InitializeGroupTenantInput,
} from '@/lib/api/setup';

export const useInitializeTenant = () => {
  return useMutation({
    mutationFn: async (params: InitializeTenantInput) => {
      const result = await setupService.initializeTenant(params);
      await setupService.waitForTenantSetup(params.p_user_id);
      return result;
    },
  });
};

export const useInitializeGroupTenant = () => {
  return useMutation({
    mutationFn: async (params: InitializeGroupTenantInput) => {
      const result = await setupService.initializeGroupTenant(params);
      await setupService.waitForTenantSetup(params.p_user_id);
      return result;
    },
  });
};

export const useInvitation = (token: string | null) => {
  return useQuery({
    queryKey: ['invitation', token],
    queryFn: () => setupService.getInvitationByToken(token!),
    enabled: !!token,
    retry: false, // Don't retry if token is invalid
  });
};

export const useAcceptInvitation = () => {
  return useMutation({
    mutationFn: (token: string) => setupService.acceptInvitation(token),
  });
};
