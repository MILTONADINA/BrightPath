/**
 * Invite staff wiring (US-21.2). One intent id per user intent: an unanswered
 * request is retried under the same id; a definitive answer or changed inputs
 * rotate it. Mutations never pause offline or replay later (FR-006).
 */
import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  issueIdentityInvitation,
  revokeIdentityInvitation,
} from "@/lib/api/identity/identity-api";
import { reissueIdentityInvitation } from "@/lib/api/identity/identity-links-api";
import type { IdentityInvitationIssued } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_MUTATION_OPTIONS, useIdentityIntent } from "@/components/identity/identity-state";
import type { InviteStaffResult, InviteStaffValues } from "@/components/identity/InviteStaffForm";

function inputsKey(values: InviteStaffValues): string {
  return [values.organizationId, values.contactEmail.toLowerCase(), values.ceilingRef].join("\u0000");
}

function requireOnline() {
  if (!navigator.onLine) throw new Error("Network Error");
}

/** Never pass a displayed secret into React Query's mutation variables. */
function invitationReference(issued: IdentityInvitationIssued): IdentityInvitationIssued {
  return {
    id: issued.id,
    state: issued.state,
    expires_at: issued.expires_at,
    version: issued.version,
    link_shown: false,
  };
}

export function useInviteStaff() {
  const [result, setResult] = useState<InviteStaffResult | null>(null);
  const issueIntent = useIdentityIntent();
  const revokeIntent = useIdentityIntent();
  const reissueIntent = useIdentityIntent();
  const lastInputs = useRef<string | null>(null);

  const issue = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    // gcTime does not scrub active mutations: only component state receives
    // the response. React Query receives no link-bearing result.
    gcTime: 0,
    mutationFn: async (values: InviteStaffValues) => {
      requireOnline();
      const issued = await issueIdentityInvitation({
        intent_id: issueIntent.current(),
        organization_id: values.organizationId,
        contact_email: values.contactEmail,
        capability_ceiling_ref: values.ceilingRef,
      });
      setResult({ kind: "issued", issued });
    },
    onSuccess: () => {
      issueIntent.rotate();
      lastInputs.current = null;
    },
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") issueIntent.rotate();
      setResult({ kind: "failed", outcome, action: "issue" });
    },
  });

  const revoke = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (issued: IdentityInvitationIssued) => {
      requireOnline();
      return revokeIdentityInvitation(issued.id, {
        intent_id: revokeIntent.current(),
        expected_version: issued.version,
      });
    },
    onSuccess: (revoked) => {
      revokeIntent.rotate();
      setResult({ kind: "revoked", issued: revoked });
    },
    onError: (error, issued) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") revokeIntent.rotate();
      setResult({ kind: "failed", outcome, action: "revoke", issued });
    },
  });

  // INV-SEC-221: a lost link is recovered by replacing the pending invitation;
  // the response carries the new link once, which the cache must not keep.
  const reissue = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    gcTime: 0,
    mutationFn: async (issued: IdentityInvitationIssued) => {
      requireOnline();
      const replacement = await reissueIdentityInvitation(issued.id, {
        intent_id: reissueIntent.current(),
        expected_version: issued.version,
      });
      setResult({ kind: "issued", issued: replacement });
    },
    onSuccess: () => reissueIntent.rotate(),
    onError: (error, issued) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") reissueIntent.rotate();
      setResult({ kind: "failed", outcome, action: "reissue", issued });
    },
  });

  /** Drop the one-time link from component state once the staff member hid it. */
  const dismissLink = () =>
    setResult((current) =>
      current?.kind === "issued"
        ? { kind: "issued", issued: { ...current.issued, setup_link: undefined, link_shown: false } }
        : current,
    );

  const submitConfirmed = (values: InviteStaffValues) => {
    const key = inputsKey(values);
    if (lastInputs.current !== null && lastInputs.current !== key) issueIntent.rotate();
    lastInputs.current = key;
    return issue.mutateAsync(values).then(() => true, () => false);
  };

  return {
    result,
    submitting: issue.isPending || revoke.isPending || reissue.isPending,
    submit: (values: InviteStaffValues) => { void submitConfirmed(values); },
    submitConfirmed,
    dismissLink,
    revoke: (issued: IdentityInvitationIssued) => revoke.mutate(invitationReference(issued)),
    reissue: (issued: IdentityInvitationIssued) => reissue.mutate(invitationReference(issued)),
  };
}
