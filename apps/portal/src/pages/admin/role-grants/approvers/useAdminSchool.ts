import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { soleGrantSchool } from '../grant-access';
import { fetchGrants } from '../grants-api';

/** The school this administrator acts in, by the same rule as School access. */
export function useAdminSchool(enabled: boolean) {
  const { profile, getCurrentOrganizationId } = useAuth();
  const profileSchool = getCurrentOrganizationId();
  const own = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () =>
      fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: enabled && !profileSchool && !!profile?.id,
    retry: false,
  });
  return {
    id: profileSchool ?? (own.data ? soleGrantSchool(own.data.data) : null),
    isLoading: own.isLoading,
    isError: !profileSchool && own.isError,
    error: own.error,
    retry: () => void own.refetch(),
  };
}
