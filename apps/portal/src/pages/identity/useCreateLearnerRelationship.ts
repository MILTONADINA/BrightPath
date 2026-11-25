/**
 * Relationship create wiring (P3 step 6, US-21.8, FR-003, FR-006). The chosen
 * school-local dates become instants at the start of that day in the school
 * time zone (the end is exclusive). One intent id per user intent: an
 * unanswered request is retried under the same id; a definitive answer or
 * changed inputs rotate it. Nothing pauses offline or replays later. A created
 * relationship refreshes the learner list from the server.
 */
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { establishLearnerRelationship } from "@/lib/api/identity/identity-api";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import { toUTC } from "@/lib/timezone-utils";
import { IDENTITY_MUTATION_OPTIONS, useIdentityIntent } from "@/components/identity/identity-state";
import type {
  RelationshipCreateResult,
  RelationshipCreateValues,
} from "@/components/identity/RelationshipCreateForm";

function inputsKey(v: RelationshipCreateValues): string {
  return [v.partyType, v.partyId.toLowerCase(), v.purpose, v.startDate, v.endDate, v.proofRef].join("\u0000");
}

export function useCreateLearnerRelationship(learnerId: string, timezone: string) {
  const queryClient = useQueryClient();
  const intent = useIdentityIntent();
  const lastInputs = useRef<string | null>(null);
  const [result, setResult] = useState<RelationshipCreateResult | null>(null);
  const startOfDay = (date: string) => toUTC(`${date}T00:00:00`, timezone).toISOString();

  const mutation = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (v: RelationshipCreateValues) =>
      establishLearnerRelationship({
        intent_id: intent.current(),
        learner_id: learnerId,
        party_type: v.partyType,
        party_id: v.partyId,
        purpose: v.purpose,
        effective_from: startOfDay(v.startDate),
        ...(v.endDate !== "" ? { effective_to: startOfDay(v.endDate) } : {}),
        proof_ref: v.proofRef,
      }),
    onSuccess: (relationship) => {
      intent.rotate();
      lastInputs.current = null;
      setResult({ kind: "created", relationship });
      void queryClient.invalidateQueries({ queryKey: ["identity", "learner-relationships", learnerId] });
    },
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") intent.rotate();
      setResult({ kind: "failed", outcome });
    },
  });

  const submit = (values: RelationshipCreateValues) => {
    const key = inputsKey(values);
    if (lastInputs.current !== null && lastInputs.current !== key) intent.rotate();
    lastInputs.current = key;
    mutation.mutate(values);
  };

  return { result, submitting: mutation.isPending, submit };
}
