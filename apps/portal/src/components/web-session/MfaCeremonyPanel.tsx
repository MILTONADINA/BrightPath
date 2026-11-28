/**
 * Feature 42 FR-010 / US-42.1 / Screen Requirements (MFA): TOTP enrolment of
 * two factors, challenge and replacement through the NestJS MFA ceremony
 * (`/auth/web-session/mfa/enroll|verify|replace`), bound by the backend to the
 * exact current BFF session and principal (cookie + CSRF; nothing in the body
 * names a user, tenant or session).
 *
 * No SMS or email fallback exists; the operator-assisted reset path is text.
 * A replacement revokes every session (server clears the cookie): the portal
 * fences its local state and asks for a fresh sign-in.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Link from "@mui/material/Link";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import Typography from "@mui/material/Typography";
import {
  CEREMONY_COPY,
  enrollMfaFactor,
  replaceMfaFactor,
  verifyMfaFactor,
  type CeremonyFailure,
  type MfaEnrolment,
} from "@/lib/web-session/bff-ceremonies-client";
import { newIntentId } from "@/lib/web-session/bff-session-http";
import { getBffSessionClient } from "@/lib/web-session/bff-session-client";
import { CeremonyAlert } from "./CeremonyShell";
import { CEREMONY_BUTTON_SX } from "./CeremonyShell.helpers";
import { StepUpDialog, type StepUpFactor } from "./StepUpDialog";
import { TotpCodeField } from "./TotpCodeField";

const MAX_FACTORS = 2;
const STEPS = ["Add authenticator", "Enter code", "Done"] as const;

type Phase = "intro" | "loading" | "pending" | "verifying" | "activated" | "signed_out";

interface Props {
  mode: "enroll" | "replace";
  /** Active factors known for this principal (opaque refs). */
  activeFactors: readonly StepUpFactor[];
  /** Factor to replace (replace mode). */
  replaceFactorRef?: string;
  onDone?: () => void;
  onSignIn: () => void;
}

function groupSecret(secret: string): string {
  return secret.replace(/=+$/, "").match(/.{1,4}/g)?.join(" ") ?? secret;
}

export function MfaCeremonyPanel({ mode, activeFactors, replaceFactorRef, onDone, onSignIn }: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [enrolment, setEnrolment] = useState<MfaEnrolment | null>(null);
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState<CeremonyFailure | null>(null);
  const [active, setActive] = useState(activeFactors.length);
  const [intentId, setIntentId] = useState(() => newIntentId());
  const [stepUpOpen, setStepUpOpen] = useState(false);
  // Factors known to this panel: the caller's plus any activated here, so the
  // second enrolment can step up (FACTOR_CHANGE) with the first factor.
  const [known, setKnown] = useState<readonly StepUpFactor[]>(activeFactors);
  const [signedOutCopy, setSignedOutCopy] = useState<string>(CEREMONY_COPY.reauth);

  const endSession = (copy: string) => {
    setEnrolment(null);
    setSignedOutCopy(copy);
    setPhase("signed_out");
    void getBffSessionClient().fenceFromDenial();
  };

  const handleFailure = (next: CeremonyFailure, back: Phase) => {
    if (next === "reauth") return endSession(CEREMONY_COPY.reauth);
    if (next === "elevation_required" && (mode === "replace" || known.length > 0)) {
      setPhase("intro");
      setStepUpOpen(true);
      return;
    }
    setFailure(next);
    setPhase(back);
  };

  const start = async () => {
    setFailure(null);
    setCode("");
    setPhase("loading");
    const result =
      mode === "replace" && replaceFactorRef
        ? await replaceMfaFactor(replaceFactorRef, intentId)
        : await enrollMfaFactor(intentId);
    if (result.ok) {
      setEnrolment(result.value);
      setPhase("pending");
      return;
    }
    if (result.failure !== "offline" && result.failure !== "elevation_required") setIntentId(newIntentId());
    handleFailure(result.failure, "intro");
  };

  const verify = async () => {
    if (!enrolment) return;
    setFailure(null);
    if (!/^[0-9]{6}$/.test(code)) {
      setFailure("code_invalid");
      return;
    }
    setPhase("verifying");
    const result = await verifyMfaFactor(enrolment.factorRef, code);
    setCode(""); // single use per time step
    if (result.ok) {
      setEnrolment(null);
      setIntentId(newIntentId());
      if (result.value.sessionsRevoked) return endSession(CEREMONY_COPY.replacedSignedOut);
      setKnown((list) => [...list, { ref: enrolment.factorRef, label: `Authenticator ${list.length + 1}` }]);
      setActive((n) => Math.min(MAX_FACTORS, n + 1));
      setPhase("activated");
      return;
    }
    if (result.failure === "not_pending" || result.failure === "binding_mismatch") {
      setEnrolment(null);
      setIntentId(newIntentId());
      return handleFailure(result.failure, "intro");
    }
    handleFailure(result.failure, "pending");
  };

  if (phase === "signed_out") {
    return (
      <Box>
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          {signedOutCopy}
        </Alert>
        <Button variant="contained" fullWidth onClick={onSignIn} sx={CEREMONY_BUTTON_SX}>
          Sign in again
        </Button>
      </Box>
    );
  }

  const stepIndex = phase === "activated" ? 2 : phase === "pending" || phase === "verifying" ? 1 : 0;
  const limitReached = mode === "enroll" && active >= MAX_FACTORS;
  const replaceMissing = mode === "replace" && !replaceFactorRef;

  return (
    <Box>
      <Stepper activeStep={stepIndex} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>

      <CeremonyAlert failure={failure} />

      {(phase === "intro" || phase === "loading") && (
        <Box>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {mode === "replace"
              ? "Replacing an authenticator signs you out everywhere. You will sign in again with the new one."
              : `Set up an authenticator app (${Math.min(active + 1, MAX_FACTORS)} of ${MAX_FACTORS}).`}
          </Typography>
          {mode === "enroll" && active === 0 && (
            <Typography variant="body2" sx={{ mb: 1 }}>{CEREMONY_COPY.secondFactor}</Typography>
          )}
          {limitReached && <Alert severity="info" role="status" sx={{ mb: 2 }}>{CEREMONY_COPY.factorLimit}</Alert>}
          {replaceMissing && (
            <Alert severity="info" role="status" sx={{ mb: 2 }}>{CEREMONY_COPY.operatorReset}</Alert>
          )}
          <Button
            variant="contained"
            fullWidth
            disabled={phase === "loading" || limitReached || replaceMissing}
            onClick={() => { void start(); }}
            sx={CEREMONY_BUTTON_SX}
          >
            {phase === "loading" && <CircularProgress size={18} sx={{ mr: 1 }} aria-hidden />}
            {mode === "replace" ? "Start replacement" : "Add authenticator"}
          </Button>
        </Box>
      )}

      {(phase === "pending" || phase === "verifying") && enrolment && (
        <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void verify(); }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Add BrightPath to your authenticator app, then enter the code it shows.
          </Typography>
          <Link href={enrolment.otpauthUri} underline="always" sx={{ display: "inline-block", minHeight: 48, py: 1.5 }}>
            Open in authenticator app on this device
          </Link>
          <Typography variant="body2" sx={{ mt: 1 }} id="mfa-secret-label">
            Or type this setup key into the app:
          </Typography>
          <Typography
            component="p"
            aria-labelledby="mfa-secret-label"
            dir="ltr"
            sx={{ fontFamily: "monospace", fontSize: "1.1rem", letterSpacing: "0.1em", my: 1.5, wordBreak: "break-all" }}
          >
            {groupSecret(enrolment.secret)}
          </Typography>
          <TotpCodeField id="mfa-verify-code" value={code} onChange={setCode} disabled={phase === "verifying"} autoFocus />
          <Button type="submit" variant="contained" fullWidth disabled={phase === "verifying"} sx={CEREMONY_BUTTON_SX}>
            {phase === "verifying" && <CircularProgress size={18} sx={{ mr: 1 }} aria-hidden />}
            Verify code
          </Button>
        </Box>
      )}

      {phase === "activated" && (
        <Box>
          <Alert severity="success" role="status" sx={{ mb: 2 }}>
            {active >= MAX_FACTORS ? "Both authenticators are set up." : "Authenticator added."}
          </Alert>
          {active < MAX_FACTORS && mode === "enroll" ? (
            <>
              <Typography variant="body2" sx={{ mb: 2 }}>{CEREMONY_COPY.secondFactor}</Typography>
              <Button variant="contained" fullWidth onClick={() => { void start(); }} sx={CEREMONY_BUTTON_SX}>
                Add second authenticator
              </Button>
            </>
          ) : (
            onDone && (
              <Button variant="contained" fullWidth onClick={onDone} sx={CEREMONY_BUTTON_SX}>
                Continue
              </Button>
            )
          )}
        </Box>
      )}

      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 3 }}>
        {CEREMONY_COPY.noFallback} {CEREMONY_COPY.operatorReset}
      </Typography>

      <StepUpDialog
        open={stepUpOpen}
        purpose="FACTOR_CHANGE"
        factors={known}
        onClose={() => setStepUpOpen(false)}
        onElevated={() => {
          setStepUpOpen(false);
          void start();
        }}
      />
    </Box>
  );
}
