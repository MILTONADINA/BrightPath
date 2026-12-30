/**
 * Feature 42 FR-001 / FR-014: recovery and setup completion through NestJS
 * (`POST /auth/web-session/recovery/complete` | `/setup/complete`).
 *
 * The single-use token is read once from the URL fragment, kept in component
 * memory only and removed from the address bar. No provider Auth, no token
 * storage, no session: completion never signs the user in; they sign in with
 * the new password through the BFF login ceremony.
 */
import { useEffect, useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { PasswordInput } from "@/components/auth/PasswordInput";
import {
  CEREMONY_COPY,
  completeLinkCeremony,
  meetsCeremonyPasswordPolicy,
  readLinkToken,
  type CeremonyFailure,
  type LinkCeremonyKind,
} from "@/lib/web-session/bff-ceremonies-client";
import { newIntentId } from "@/lib/web-session/bff-session-http";
import { CeremonyAlert, CeremonyShell } from "./CeremonyShell";
import { CEREMONY_BUTTON_SX } from "./CeremonyShell.helpers";

interface Props {
  kind: LinkCeremonyKind;
  onSignIn: () => void;
}

const TEXT: Record<LinkCeremonyKind, { title: string; subtitle: string; submit: string }> = {
  recovery: {
    title: "Choose a new password",
    subtitle: "Enter a new password for your BrightPath account.",
    submit: "Set new password",
  },
  setup: {
    title: "Set up your account",
    subtitle: "Choose the password you will use to sign in to BrightPath.",
    submit: "Set password",
  },
};

type Phase = "reading" | "ready" | "submitting" | "done" | "link_invalid";

export function LinkCompletionForm({ kind, onSignIn }: Props) {
  const [phase, setPhase] = useState<Phase>("reading");
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [failure, setFailure] = useState<CeremonyFailure | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  // One intent per attempt, reused if the response is lost (same outcome).
  const [intentId, setIntentId] = useState<string>(() => newIntentId());

  useEffect(() => {
    const read = readLinkToken(window.location.hash);
    if (window.location.hash) {
      window.history.replaceState(null, document.title, window.location.pathname);
    }
    setToken(read);
    setPhase(read ? "ready" : "link_invalid");
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setLocalError(null);
    if (!meetsCeremonyPasswordPolicy(password)) {
      setLocalError(CEREMONY_COPY.passwordPolicy);
      return;
    }
    if (password !== confirm) {
      setLocalError(CEREMONY_COPY.passwordMismatch);
      return;
    }
    if (!token) {
      setPhase("link_invalid");
      return;
    }
    setPhase("submitting");
    const result = await completeLinkCeremony(kind, token, password, undefined, intentId);
    if (result.ok) {
      setToken(null);
      setPassword("");
      setConfirm("");
      setPhase("done");
      return;
    }
    if (result.failure === "link_invalid") {
      setToken(null);
      setPhase("link_invalid");
      return;
    }
    // A definitive refusal ends this intent; the next attempt uses a fresh one.
    if (result.failure !== "offline") setIntentId(newIntentId());
    setFailure(result.failure);
    setPhase("ready");
  };

  const { title, subtitle, submit: submitLabel } = TEXT[kind];

  if (phase === "reading") {
    return (
      <CeremonyShell title={title}>
        <Box role="status" aria-live="polite" sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress aria-label="Checking your link" />
        </Box>
      </CeremonyShell>
    );
  }

  if (phase === "link_invalid" || phase === "done") {
    const done = phase === "done";
    return (
      <CeremonyShell title={done ? "Password set" : "Link no longer valid"}>
        <Alert severity={done ? "success" : "warning"} role={done ? "status" : "alert"} sx={{ mb: 3 }}>
          {done ? CEREMONY_COPY.linkCompleted : CEREMONY_COPY.linkInvalid}
        </Alert>
        <Button variant="contained" fullWidth onClick={onSignIn} sx={CEREMONY_BUTTON_SX}>
          Go to sign in
        </Button>
      </CeremonyShell>
    );
  }

  const busy = phase === "submitting";
  return (
    <CeremonyShell title={title} subtitle={subtitle}>
      <CeremonyAlert failure={failure} message={localError} />
      <Box component="form" noValidate onSubmit={(e) => { void submit(e); }} aria-busy={busy}>
        <Box sx={{ mb: 2 }}>
          <PasswordInput
            id={`${kind}-new-password`}
            label="New password"
            value={password}
            onChange={setPassword}
            required
            showStrength
          />
        </Box>
        <Box sx={{ mb: 1 }}>
          <PasswordInput
            id={`${kind}-confirm-password`}
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
            required
            showStrength={false}
            matchValue={password}
            showMatchIndicator
          />
        </Box>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 2.5 }}>
          {CEREMONY_COPY.passwordPolicy}
        </Typography>
        <Button type="submit" variant="contained" fullWidth disabled={busy} sx={CEREMONY_BUTTON_SX}>
          {busy && <CircularProgress size={18} sx={{ mr: 1 }} aria-hidden />}
          {busy ? "Saving..." : submitLabel}
        </Button>
        <Button type="button" variant="text" fullWidth onClick={onSignIn} sx={{ ...CEREMONY_BUTTON_SX, mt: 1 }}>
          Back to sign in
        </Button>
      </Box>
    </CeremonyShell>
  );
}
