/**
 * /identity/account (US-21.4, FR-014, FR-027, FR-007). Thin page over the
 * contact change ceremony: start, prove the current contact, prove the new
 * contact, cancel. The backend keeps it server-denied in the current profile;
 * the denied state is rendered from the server code.
 *
 * - The open change is read fresh (never cached, never offline).
 * - Every mutation is online-only and never queued (networkMode "always",
 *   retry false); a lost answer is retried by the user under the SAME intent.
 * - The new contact is held only in memory for the prove-new step; after a
 *   reload the user types it again (the server stores only a digest).
 */
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  cancelIdentityContactChange,
  getCurrentIdentityContactChange,
  proveNewIdentityContact,
  proveOldIdentityContact,
  requestIdentityContactChange,
} from "@/lib/api/identity/identity-api";
import type {
  IdentityContactChange,
  IdentityContactChangeResult,
  IdentityContactChannel,
} from "@/lib/api/identity/identity-api-types";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  AccountContactView,
  type AccountContactResult,
} from "@/components/identity/AccountContactView";
import {
  IDENTITY_MUTATION_OPTIONS,
  IDENTITY_QUERY_OPTIONS,
  useIdentityIntent,
} from "@/components/identity/identity-state";

type UiState = NonNullable<IdentityContactChangeResult["state"]>;

function uiState(change: IdentityContactChange): UiState {
  switch (change.state) {
    case "completed":
      return "completed";
    case "disputed":
      return "disputed";
    case "cancelled":
    case "expired":
      return "ended";
    default:
      return "proof_pending";
  }
}

type Step =
  | { kind: "old"; code: string }
  | { kind: "new"; code: string; newContact: string }
  | { kind: "cancel" };

interface StartInput {
  channel: IdentityContactChannel;
  newContact: string;
  oldLost: boolean;
}

export default function IdentityAccountPage() {
  const online = useOnlineStatus();
  const startIntent = useIdentityIntent();
  const stepIntent = useIdentityIntent();
  const lastStart = useRef<string | null>(null);
  const newContactRef = useRef<string | null>(null);
  const lastStep = useRef<string | null>(null);
  const [change, setChange] = useState<IdentityContactChange | null | undefined>(undefined);
  const [result, setResult] = useState<AccountContactResult | null>(null);

  const current = useQuery({
    ...IDENTITY_QUERY_OPTIONS,
    queryKey: ["identity", "contact-change", "current"],
    queryFn: getCurrentIdentityContactChange,
    enabled: online,
  });
  const shown = change === undefined ? (current.data?.item ?? null) : change;

  const settle = (view: IdentityContactChange) => {
    setChange(view);
    setResult({ kind: "state", state: uiState(view) });
    if (view.state !== "open" && view.state !== "old_proven" && view.state !== "new_proven") {
      newContactRef.current = null;
    }
  };
  const fail = (error: unknown, intent: { rotate: () => void }) => {
    const outcome = mapIdentityError(error);
    if (outcome.kind !== "indeterminate") intent.rotate();
    setResult({ kind: "failed", outcome });
  };

  const start = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (input: StartInput) =>
      requestIdentityContactChange({
        intent_id: startIntent.current(),
        channel: input.channel,
        new_contact: input.newContact,
        old_channel_lost: input.oldLost,
      }),
    onSuccess: (view, input) => {
      startIntent.rotate();
      newContactRef.current = input.newContact;
      settle(view);
    },
    onError: (error) => fail(error, startIntent),
  });

  const step = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (input: Step) => {
      const id = shown?.id;
      if (!id) return Promise.reject(new Error("No open contact change"));
      // A different step (or code) is a new intent; an identical retry reuses it.
      const signature = JSON.stringify(input);
      if (lastStep.current !== null && lastStep.current !== signature) stepIntent.rotate();
      lastStep.current = signature;
      const intentId = stepIntent.current();
      if (input.kind === "old") return proveOldIdentityContact(id, { code: input.code }, intentId);
      if (input.kind === "new") {
        return proveNewIdentityContact(
          id,
          { code: input.code, new_contact: input.newContact },
          intentId,
        );
      }
      return cancelIdentityContactChange(id, intentId);
    },
    onSuccess: (view) => {
      stepIntent.rotate();
      settle(view);
    },
    onError: (error) => fail(error, stepIntent),
  });

  const reload = () => {
    setChange(undefined);
    setResult(null);
    void current.refetch();
  };

  const loadFailure: AccountContactResult | null = current.error
    ? { kind: "failed", outcome: mapIdentityError(current.error) }
    : null;

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 1, sm: 3 } }}>
      <AccountContactView
        online={online}
        submitting={start.isPending || step.isPending}
        result={result ?? loadFailure}
        loading={online && current.isPending && change === undefined}
        change={shown}
        newContactKnown={newContactRef.current !== null}
        onStart={(channel, newContact, oldLost) => {
          const signature = `${channel}\u0000${newContact}\u0000${oldLost}`;
          // Changed inputs are a new intent; an identical retry keeps the intent.
          if (lastStart.current !== null && lastStart.current !== signature) startIntent.rotate();
          lastStart.current = signature;
          start.mutate({ channel, newContact, oldLost });
        }}
        onProveOld={(code) => step.mutate({ kind: "old", code })}
        onProveNew={(code, typed) => {
          const newContact = typed ?? newContactRef.current;
          if (!newContact) return;
          if (typed) newContactRef.current = typed;
          step.mutate({ kind: "new", code, newContact });
        }}
        onCancel={() => step.mutate({ kind: "cancel" })}
        onReload={reload}
      />
    </Box>
  );
}
