/**
 * Feature 42 FR-001 / FR-010 / Screen Requirements "MFA": the public
 * /auth/mfa page. In BFF mode it mounts MfaCeremonyPanel, which runs TOTP
 * enrolment (two factors on two devices or apps at first sign-in for the MFA
 * population) and verification through the NestJS ceremony bound to the
 * exact current session and principal. No SMS or email fallback; the
 * operator-assisted reset path is text only.
 *
 * Legacy and unavailable modes render nothing: provider MFA is never called
 * from this page.
 *
 * OPEN QUESTION (FR-001, s42): the API table lists no operation that returns
 * the principal's active factor references or a challenge for an already
 * enrolled factor outside elevation, so the page starts with no known factor
 * (enrolment). A principal whose factors already exist gets the generic
 * elevation/operator-reset path, never a weaker challenge.
 */
import { useNavigate } from "react-router-dom";
import { CeremonyShell } from "@/components/web-session/CeremonyShell";
import { MfaCeremonyPanel } from "@/components/web-session/MfaCeremonyPanel";
import type { StepUpFactor } from "@/components/web-session/StepUpDialog";
import { clearMfaRequired } from "@/lib/web-session/mfa-requirement";
import { isBffSessionMode } from "@/lib/web-session/session-mode";

const NO_FACTORS: readonly StepUpFactor[] = [];

export default function MfaCeremonyPage() {
  const navigate = useNavigate();
  if (!isBffSessionMode()) return null;
  return (
    <CeremonyShell
      title="Set up two-step sign-in"
      subtitle="Your account needs an authenticator app code at sign-in."
    >
      <MfaCeremonyPanel
        mode="enroll"
        activeFactors={NO_FACTORS}
        onDone={() => {
          clearMfaRequired();
          // A full reload re-reads the live principal through the BFF.
          window.location.assign("/auth");
        }}
        onSignIn={() => {
          clearMfaRequired();
          void navigate("/auth", { replace: true });
        }}
      />
    </CeremonyShell>
  );
}
