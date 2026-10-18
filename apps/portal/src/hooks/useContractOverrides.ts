/**
 * useContractOverrides Hook
 *
 * React Query hooks for managing contract overrides.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchTenantsForAdmin,
  fetchContractOverrides,
  createContractOverride,
  type CreateContractOverrideInput,
} from '@/lib/api/contractOverrides';
import { useToast } from '@/hooks/useToast';

export function useTenantsList() {
  return useQuery({
    queryKey: ['all-tenants'],
    queryFn: fetchTenantsForAdmin,
  });
}

export function useContractOverridesByTenant(tenantId: string) {
  return useQuery({
    queryKey: ['contract-overrides', tenantId],
    queryFn: () => fetchContractOverrides(tenantId),
    enabled: !!tenantId,
  });
}

export function useCreateContractOverride() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (input: CreateContractOverrideInput) => createContractOverride(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['contract-overrides'] });
      toast({ title: 'Override created successfully' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to create override',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}
