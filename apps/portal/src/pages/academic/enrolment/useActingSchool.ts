/**
 * The one school the enrolment sections act in: the profile's school, else the
 * single grant school of the session (`grant_schools` of GET /auth/roles, held by
 * the auth context). It reads nothing itself. The server authorizes it.
 */
import { useAuth } from '@/contexts/AuthContext';

export function useActingSchool() {
  const { profile, getCurrentOrganizationId } = useAuth();
  return { organizationId: getCurrentOrganizationId(), personId: profile?.id ?? '' };
}
