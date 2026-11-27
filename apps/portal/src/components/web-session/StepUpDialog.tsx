/**
 * Feature 42 FR-009 / FR-010 / FR-014 step-up dialog. States the purpose and
 * the 15-minute window, then runs the NestJS elevation ceremony
 * (`POST /auth/web-session/elevate`: current password + fresh TOTP) through
 * elevateBffSession. Only a 200 from that ceremony for the same purpose counts
 * as elevation: there is no biometric, passkey, notification, SMS or email
 * option, and a local biometric result is never accepted or forwarded.
 */
import { useEffect, useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Typography from "@mui/material/Typography";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { elevateBffSession, type BffElevationPurpose } from "@/lib/web-session/bff-elevation";
import { CEREMONY_COPY } from "@/lib/web-session/bff-ceremonies-client";
import { CEREMONY_BUTTON_SX } from "./CeremonyShell.helpers";
import { TotpCodeField } from "./TotpCodeField";

export interface StepUpFactor {
  /** Opaque factor reference (UUID) from the backend. */
  ref: string;
  label: string;
}

export const STEP_UP_PURPOSE_LABELS: Record<BffElevationPurpose, string> = {
  ROLE_GRANT: "Change a person's role or access",
  FACTOR_CHANGE: "Replace an authenticator",
  TENANT_LIFECYCLE: "Change the school account status",
  PLATFORM_ROLE_GRANT: "Grant or remove platform access",
  PLATFORM_TENANT_LIFECYCLE: "Create, change or retire a school account",
};

const DENIED = "Your password or authenticator code could not be verified.";

interface Props {
  open: boolean;
  purpose: BffElevationPurpose;
  factors: readonly StepUpFactor[];
  onClose: () => void;
  /** Called only after the server granted elevation for this purpose. */
  onElevated: (expiresAt: string) => void;
}

export function StepUpDialog({ open, purpose, factors, onClose, onElevated }: Props) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factorRef, setFactorRef] = useState<string>(factors[0]?.ref ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPassword("");
      setCode("");
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!factors.some((f) => f.ref === factorRef)) setFactorRef(factors[0]?.ref ?? "");
  }, [factors, factorRef]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!/^[0-9]{6}$/.test(code)) {
      setError(CEREMONY_COPY.codeShape);
      return;
    }
    setBusy(true);
    try {
      const outcome = await elevateBffSession({ purpose, password, factorRef, code });
      if (outcome.kind === "elevated" && outcome.purpose === purpose) {
        setPassword("");
        setCode("");
        onElevated(outcome.expiresAt);
        return;
      }
      // A TOTP step is single use: never resubmit the same code.
      setCode("");
      if (outcome.kind === "rate_limited") setError(CEREMONY_COPY.throttled);
      else if (outcome.kind === "unavailable") setError(CEREMONY_COPY.degraded);
      else setError(DENIED);
    } finally {
      setBusy(false);
    }
  };

  const noFactor = factors.length === 0;
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} aria-labelledby="step-up-title" fullWidth maxWidth="xs">
      <form noValidate onSubmit={(e) => { void submit(e); }} aria-busy={busy}>
        <DialogTitle id="step-up-title">Confirm it is you</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {CEREMONY_COPY.stepUp}
          </Typography>
          <Typography variant="body2" sx={{ mb: 2, fontWeight: 600 }}>
            Action: {STEP_UP_PURPOSE_LABELS[purpose]}
          </Typography>
          {error && (
            <Alert severity="error" role="alert" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {noFactor ? (
            <Alert severity="info" role="status">
              {CEREMONY_COPY.noFallback} {CEREMONY_COPY.operatorReset}
            </Alert>
          ) : (
            <>
              <PasswordInput
                id="step-up-password"
                label="Current password"
                value={password}
                onChange={setPassword}
                required
                showStrength={false}
              />
              {factors.length > 1 && (
                <RadioGroup
                  aria-label="Authenticator to use"
                  value={factorRef}
                  onChange={(e) => setFactorRef(e.target.value)}
                  sx={{ my: 1 }}
                >
                  {factors.map((f) => (
                    <FormControlLabel key={f.ref} value={f.ref} control={<Radio />} label={f.label} />
                  ))}
                </RadioGroup>
              )}
              <TotpCodeField id="step-up-code" value={code} onChange={setCode} disabled={busy} />
              <Typography variant="caption" color="text.secondary" component="p">
                {CEREMONY_COPY.noFallback} {CEREMONY_COPY.operatorReset}
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy} sx={CEREMONY_BUTTON_SX}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={busy || noFactor} sx={CEREMONY_BUTTON_SX}>
            {busy && <CircularProgress size={18} sx={{ mr: 1 }} aria-hidden />}
            Confirm
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
