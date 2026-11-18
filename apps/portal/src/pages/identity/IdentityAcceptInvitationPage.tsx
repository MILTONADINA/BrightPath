/**
 * /identity/accept#t=... (US-21.3, FR-019, FR-026, FR-007; feature 96 O-96-3
 * fragment form; the legacy ?token= query is still read). The token is
 * read from the link into memory only: never into a query key, storage or a
 * log. Every definitive failure (including a missing or malformed link) shows
 * the one generic refusal; an unanswered request stays pending and is retried
 * under the same intent id.
 */
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { acceptIdentityInvitation } from "@/lib/api/identity/identity-api";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  AcceptInvitationView,
  type AcceptInvitationState,
} from "@/components/identity/AcceptInvitationView";
import { IDENTITY_MUTATION_OPTIONS, useIdentityIntent } from "@/components/identity/identity-state";

const TOKEN_SHAPE = /^[0-9a-f]{64}$/;

export default function IdentityAcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const intent = useIdentityIntent();
  const [token] = useState(
    () => new URLSearchParams(hash.replace(/^#/, "")).get("t") ?? searchParams.get("token") ?? "",
  );
  const [state, setState] = useState<AcceptInvitationState>(() =>
    TOKEN_SHAPE.test(token) ? "ready" : "refused",
  );

  const accept = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: () => acceptIdentityInvitation({ intent_id: intent.current(), token }),
    onMutate: () => setState("submitting"),
    onSuccess: () => {
      intent.rotate();
      setState("accepted");
    },
    onError: (error) => {
      const outcome = mapIdentityError(error, "accept");
      if (outcome.kind === "indeterminate" || outcome.kind === "offline") {
        setState("pending");
        return;
      }
      if (outcome.kind === "reauth") {
        setState("signin");
        return;
      }
      intent.rotate();
      if (outcome.kind === "unavailable") setState("unavailable");
      else if (outcome.kind === "quota") setState("quota");
      else setState("refused");
    },
  });

  return (
    <AcceptInvitationView
      state={state}
      online={online}
      onAccept={() => {
        if (online && !accept.isPending) accept.mutate();
      }}
      onContinue={() => {
        void navigate("/dashboard"); // void: router navigation does not reject unhandled
      }}
    />
  );
}
