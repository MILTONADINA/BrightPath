import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchLmsCapabilities,
  isLmsOperationDisabled,
  type LmsCapabilityName,
} from "@/lib/api/lms/capabilities";

/**
 * FR-001 / US-66.1: the LMS capabilities the caller's tenant profile enables.
 *
 * A disabled-operation answer (code RELEASE.OPERATION.DISABLED, whatever the HTTP
 * status) means "nothing enabled", not an error. Any other failure stays an error
 * so the caller can show an alert; it never turns into "enabled".
 */
export function useLmsCapabilities() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id ?? null;
  return useQuery<LmsCapabilityName[]>({
    queryKey: ["lms-capabilities", tenantId],
    queryFn: async () => {
      try {
        return await fetchLmsCapabilities();
      } catch (error) {
        if (isLmsOperationDisabled(error)) return [];
        throw error;
      }
    },
    enabled: !!tenantId,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

/** Whether one named capability is enabled; false while loading or on error. */
export function useLmsCapability(capability: LmsCapabilityName) {
  const query = useLmsCapabilities();
  return {
    ...query,
    isCapabilityEnabled:
      query.isSuccess && (query.data ?? []).includes(capability),
  };
}
