/**
 * Parent-facing student hooks
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchChildrenForParent } from '@/lib/api/students';

/**
 * Hook for fetching all children linked to a parent
 */
export function useChildrenForParent(parentProfileId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['parent-children', parentProfileId],
    queryFn: async () => {
      if (!parentProfileId || !profile?.tenant_id) return [];
      return fetchChildrenForParent(parentProfileId);
    },
    enabled: !!parentProfileId && !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}
