/**
 * The one school the enrolment sections act in: the profile's school, else the
 * single school of the caller's own ACTIVE grants. The server authorizes it.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';

export function useActingSchool() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: !profileSchool && !!profile?.id,
    staleTime: 0,
    retry: false,
  });
  const organizationId = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  return { ownGrants, organizationId, personId: profile?.id ?? '' };
}
