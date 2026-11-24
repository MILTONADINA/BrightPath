/**
 * The guardian's live learner set (P3 build plan step 7, G-04).
 *
 * Reads `GET /relationships/me/learners`, which takes no parent id: the server
 * derives the party, tenant and schools from the verified session (R15). That
 * replaces the portal's caller-supplied `/parents/:parentId/children` read, so
 * a revoked relationship drops the learner from the next read instead of
 * lingering in a cache (FR-012).
 */
import { useQuery } from "@tanstack/react-query";
import { listMyLearners } from "@/lib/api/identity";
import { useAuth } from "@/contexts/AuthContext";

export const LIVE_LEARNERS_QUERY_KEY = "parent-live-learners";

export function useMyLearners() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [LIVE_LEARNERS_QUERY_KEY, profile?.tenant_id, profile?.id],
    queryFn: () => listMyLearners(),
    enabled: !!profile?.tenant_id && !!profile?.id,
    // Never serve a cached learner set after a revoke: every mount re-reads.
    staleTime: 0,
  });
}
