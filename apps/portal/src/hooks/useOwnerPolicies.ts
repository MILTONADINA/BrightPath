/**
 * useOwnerPolicies Hook
 *
 * Manages policy template CRUD and distribution for organization owners.
 * Uses the API layer instead of direct Supabase calls.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPolicyTemplates,
  createPolicyTemplate,
  distributePolicyTemplate,
  type PolicyTemplateInput,
  type PolicyTemplate,
} from '@/lib/api/policies';
import { useToast } from '@/hooks/useToast';

interface UseOwnerPoliciesOptions {
  organizationId?: string;
}

export function useOwnerPolicies(options: UseOwnerPoliciesOptions = {}) {
  const { organizationId } = options;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Query for fetching policy templates
  const templatesQuery = useQuery({
    queryKey: ['policy-templates', organizationId],
    queryFn: () => fetchPolicyTemplates(organizationId),
    enabled: !!organizationId,
  });

  // Mutation for creating a policy template
  const createMutation = useMutation({
    mutationFn: (data: PolicyTemplateInput) => createPolicyTemplate(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['policy-templates'] });
      toast({ title: 'Template created successfully' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to create template',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Mutation for distributing a policy template
  const distributeMutation = useMutation({
    mutationFn: (input: { templateId: string; tenantIds: string[] }) =>
      distributePolicyTemplate({
        template_id: input.templateId,
        tenant_ids: input.tenantIds,
      }),
    onSuccess: () => {
      toast({ title: 'Template distributed to selected institutions' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to distribute template',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    // Data
    templates: templatesQuery.data ?? [],
    isLoading: templatesQuery.isLoading,
    isError: templatesQuery.isError,
    error: templatesQuery.error,
    // INV-TRUTH-001: a failed template read remains retryable to every owner UI.
    refetch: templatesQuery.refetch,

    // Mutations
    createTemplate: createMutation.mutate,
    isCreating: createMutation.isPending,

    distributeTemplate: distributeMutation.mutate,
    isDistributing: distributeMutation.isPending,
  };
}

export type { PolicyTemplate, PolicyTemplateInput };
