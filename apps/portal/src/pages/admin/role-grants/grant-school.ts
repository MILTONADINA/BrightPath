import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { soleGrantSchool } from './grant-access';
import { fetchGrants } from './grants-api';

/**
 * The school an access screen acts in. An invited administrator's profile names
 * no school, so the caller's own ACTIVE grants are read (guarded) instead.
 */
export function useGrantSchool(admitted: boolean) {
  const { profile, getCurrentOrganizationId } = useAuth();
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () =>
      fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: admitted && !profileSchool && !!profile?.id,
    staleTime: 0,
  });
  return {
    school: profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null),
    loading: admitted && !profileSchool && ownGrants.isLoading,
    failed: admitted && !profileSchool && ownGrants.isError,
    retry: () => void ownGrants.refetch(),
  };
}
