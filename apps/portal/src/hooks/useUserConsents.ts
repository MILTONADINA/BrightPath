/**
 * useUserConsents — read + manage the current user's GDPR consent records.
 *
 * Backed by the append-only public.user_consents table. "Current" consent for a
 * purpose is the most recent row for that purpose. Accepting or withdrawing
 * appends a new row (history is never mutated).
 */

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchUserConsents,
  recordConsent,
  type UserConsentRow,
} from "@/lib/api/userConsents";
import {
  CONSENT_DEFINITIONS,
  getConsentDefinition,
  type ConsentDefinition,
  type ConsentPurpose,
} from "@/lib/constants/consents";

export interface ConsentStatus {
  definition: ConsentDefinition;
  /** Most recent consent row for this purpose, if any. */
  current: UserConsentRow | null;
  /** True if the latest row is an acceptance (not a withdrawal). */
  accepted: boolean;
  /** True if accepted, but on an older version than the current document. */
  outdated: boolean;
}

/** Reduce a flat (newest-first) history into the latest row per purpose. */
export function deriveConsentStatuses(
  history: UserConsentRow[]
): ConsentStatus[] {
  const latestByPurpose = new Map<string, UserConsentRow>();
  // history is ordered newest-first, so the first row seen per purpose wins.
  for (const row of history) {
    if (!latestByPurpose.has(row.purpose)) {
      latestByPurpose.set(row.purpose, row);
    }
  }

  return CONSENT_DEFINITIONS.map((definition) => {
    const current = latestByPurpose.get(definition.purpose) ?? null;
    const accepted = current?.accepted === true;
    const outdated = accepted && current?.version !== definition.version;
    return { definition, current, accepted, outdated };
  });
}

export function useUserConsents() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const historyQuery = useQuery({
    queryKey: ["user-consents", user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error("User not authenticated");
      return fetchUserConsents();
    },
    enabled: !!user?.id,
  });
  const history = historyQuery.data;

  // A missing value while pending/failed is unknown, not an empty history.
  const statuses = useMemo(
    () => (history ? deriveConsentStatuses(history) : []),
    [history],
  );

  const setConsent = useMutation({
    mutationFn: async ({
      purpose,
      accepted,
    }: {
      purpose: ConsentPurpose;
      accepted: boolean;
    }) => {
      if (!user?.id) throw new Error("User not authenticated");
      const definition = getConsentDefinition(purpose);
      if (!definition) throw new Error(`Unknown consent purpose: ${purpose}`);

      return recordConsent({
        purpose,
        version: definition.version,
        accepted,
      });
    },
    onSuccess: async (_data, variables) => {
      toast.success(
        variables.accepted ? "Consent recorded" : "Consent withdrawn"
      );
      await queryClient.invalidateQueries({ queryKey: ["user-consents", user?.id] });
    },
    onError: (error: Error) => {
      toast.error(`Could not update consent: ${error.message}`);
    },
  });

  return {
    statuses,
    history,
    isLoading: historyQuery.isLoading,
    error: historyQuery.error,
    refetch: historyQuery.refetch,
    isSuccess: historyQuery.isSuccess,
    setConsent,
  };
}
