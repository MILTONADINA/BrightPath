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

export function useInviteStaff() {
  const [result, setResult] = useState<InviteStaffResult | null>(null);
  const issueIntent = useIdentityIntent();
  const revokeIntent = useIdentityIntent();
  const reissueIntent = useIdentityIntent();
  const lastInputs = useRef<string | null>(null);

  const issue = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    // INV-SEC-218: the response carries a one-time link; the mutation cache
    // must not keep it once this component has read it.
    gcTime: 0,
    mutationFn: (values: InviteStaffValues) =>
      issueIdentityInvitation({
        intent_id: issueIntent.current(),
        organization_id: values.organizationId,
        contact_email: values.contactEmail,
        capability_ceiling_ref: values.ceilingRef,
      }),
    onSuccess: (issued) => {
      issueIntent.rotate();
      lastInputs.current = null;
      setResult({ kind: "issued", issued });
    },
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") issueIntent.rotate();
      setResult({ kind: "failed", outcome, action: "issue" });
    },
  });

  const revoke = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (issued: IdentityInvitationIssued) =>
      revokeIdentityInvitation(issued.id, {
        intent_id: revokeIntent.current(),
        expected_version: issued.version,
      }),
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
    mutationFn: (issued: IdentityInvitationIssued) =>
      reissueIdentityInvitation(issued.id, {
        intent_id: reissueIntent.current(),
        expected_version: issued.version,
      }),
    onSuccess: (replacement) => {
      reissueIntent.rotate();
      setResult({ kind: "issued", issued: replacement });
    },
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

  const submit = (values: InviteStaffValues) => {
    const key = inputsKey(values);
    if (lastInputs.current !== null && lastInputs.current !== key) issueIntent.rotate();
    lastInputs.current = key;
    issue.mutate(values);
  };

  return {
    result,
    submitting: issue.isPending || revoke.isPending || reissue.isPending,
    submit,
    dismissLink,
    revoke: (issued: IdentityInvitationIssued) => revoke.mutate(issued),
    reissue: (issued: IdentityInvitationIssued) => reissue.mutate(issued),
  };
}
