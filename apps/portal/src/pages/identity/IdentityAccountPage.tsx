/**
 * /identity/account (US-21.4, FR-014, FR-007). Thin page over the contact
 * change ceremony. The backend keeps it server-denied in the current profile;
 * the denied state is rendered from the server code after a user's submit.
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import { useMutation } from "@tanstack/react-query";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { requestIdentityContactChange } from "@/lib/api/identity/identity-api";
import type { IdentityContactChannel } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError } from "@/lib/api/identity/identity-error-map";
import {
  AccountContactView,
  type AccountContactResult,
} from "@/components/identity/AccountContactView";
import { IDENTITY_MUTATION_OPTIONS, useIdentityIntent } from "@/components/identity/identity-state";

export default function IdentityAccountPage() {
  const online = useOnlineStatus();
  const intent = useIdentityIntent();
  const [lastChannel, setLastChannel] = useState<IdentityContactChannel | null>(null);
  const [result, setResult] = useState<AccountContactResult | null>(null);

  const change = useMutation({
    ...IDENTITY_MUTATION_OPTIONS,
    mutationFn: (channel: IdentityContactChannel) =>
      requestIdentityContactChange({ intent_id: intent.current(), channel }),
    onSuccess: (response) => {
      intent.rotate();
      setResult(response?.state ? { kind: "state", state: response.state } : null);
    },
    onError: (error) => {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") intent.rotate();
      setResult({ kind: "failed", outcome });
    },
  });

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 1, sm: 3 } }}>
      <AccountContactView
        online={online}
        submitting={change.isPending}
        result={result}
        onStart={(channel) => {
          if (lastChannel !== null && lastChannel !== channel) intent.rotate();
          setLastChannel(channel);
          change.mutate(channel);
        }}
      />
    </Box>
  );
}
