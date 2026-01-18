import { useMutation, useQuery } from "@tanstack/react-query";
import { setupService, InitializeTenantInput, InitializeGroupTenantInput } from "@/lib/api/setup";

export const useInitializeTenant = () => {
  return useMutation({
    mutationFn: async (params: InitializeTenantInput & { userId: string }) => {
       await setupService.initializeTenant(params);
       await setupService.waitForTenantSetup(params.userId);
    },
  });
};

export const useInitializeGroupTenant = () => {
  return useMutation({
    mutationFn: async (params: InitializeGroupTenantInput & { userId: string }) => {
      await setupService.initializeGroupTenant(params);
      await setupService.waitForTenantSetup(params.userId);
    },
  });
};

export const useInvitation = (token: string | null) => {
  return useQuery({
    queryKey: ["invitation", token],
    queryFn: () => setupService.getInvitationByToken(token!),
    enabled: !!token,
    retry: false, // Don't retry if token is invalid
  });
};

export const useAcceptInvitation = () => {
  return useMutation({
    mutationFn: ({ token, userId }: { token: string; userId: string }) =>
      setupService.acceptInvitation(token, userId),
  });
};
