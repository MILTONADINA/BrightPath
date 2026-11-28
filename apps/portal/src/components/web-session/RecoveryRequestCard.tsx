/**
 * Feature 42 FR-001 / FR-014: identity-opaque recovery request through
 * `POST /auth/web-session/recovery/start`. Whatever the account state the
 * confirmation is always "If this address can sign in, we sent a link.";
 * only transport states (throttled, unavailable, offline) differ, and none
 * of them names an account. No provider call, no token.
 */
import { useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import {
  CEREMONY_COPY,
  isValidRecoveryEmail,
  startRecovery,
  type CeremonyFailure,
} from "@/lib/web-session/bff-ceremonies-client";
import { CeremonyAlert, CeremonyShell } from "./CeremonyShell";
import { CEREMONY_BUTTON_SX } from "./CeremonyShell.helpers";

interface Props {
  onBack: () => void;
}

const INVALID_EMAIL = "Please enter a valid email address.";

export function RecoveryRequestCard({ onBack }: Props) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState<CeremonyFailure | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setLocalError(null);
    if (!isValidRecoveryEmail(email.trim())) {
      setLocalError(INVALID_EMAIL);
      return;
    }
    setBusy(true);
    try {
      const result = await startRecovery(email);
      if (result.ok) {
        setSent(true);
        setEmail("");
      } else if (result.failure === "rejected") {
        setLocalError(INVALID_EMAIL);
      } else {
        setFailure(result.failure);
      }
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <CeremonyShell title="Check your email">
        <Alert severity="info" role="status" sx={{ mb: 3 }}>
          {CEREMONY_COPY.identityOpaque}
        </Alert>
        <Button variant="contained" fullWidth onClick={onBack} sx={CEREMONY_BUTTON_SX}>
          Back to sign in
        </Button>
      </CeremonyShell>
    );
  }

  return (
    <CeremonyShell
      title="Reset your password"
      subtitle="Enter the email address you use for BrightPath. If it can sign in, we will send a link."
    >
      <CeremonyAlert failure={failure} message={localError} />
      <Box component="form" noValidate onSubmit={(e) => { void submit(e); }} aria-busy={busy}>
        <TextField
          id="recovery-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          fullWidth
          disabled={busy}
          error={localError !== null}
          sx={{ mb: 2.5 }}
          slotProps={{ htmlInput: { autoComplete: "email", maxLength: 320, dir: "ltr" } }}
        />
        <Button type="submit" variant="contained" fullWidth disabled={busy} sx={CEREMONY_BUTTON_SX}>
          {busy && <CircularProgress size={18} sx={{ mr: 1 }} aria-hidden />}
          {busy ? "Sending..." : "Send link"}
        </Button>
        <Button type="button" variant="text" fullWidth onClick={onBack} sx={{ ...CEREMONY_BUTTON_SX, mt: 1 }}>
          Back to sign in
        </Button>
      </Box>
    </CeremonyShell>
  );
}
