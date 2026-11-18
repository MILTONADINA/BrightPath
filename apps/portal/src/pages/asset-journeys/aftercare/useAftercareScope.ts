import { useAuth } from '@/contexts/AuthContext';

export interface AftercareScopeProps {
  /** School leaf; defaults to the signed-in profile's organization. */
  organizationId?: string | null;
  /** Signed-in principal id; defaults to the auth session user. */
  currentUserId?: string | null;
  /** Connectivity from the workspace; the portal journeys are online only. */
  online?: boolean;
}

/**
 * The school leaf and principal these panels act for. The server derives the
 * authoritative scope; these values only drive presentation (for example the
 * separation-of-duties hint) and the explicit organizationId parameter.
 */
export function useAftercareScope(props: AftercareScopeProps): {
  organizationId: string | null;
  currentUserId: string | null;
} {
  const auth = useAuth();
  const organizationId = props.organizationId ?? auth.getCurrentOrganizationId?.() ?? null;
  const currentUserId = props.currentUserId ?? auth.user?.id ?? null;
  return { organizationId, currentUserId };
}
