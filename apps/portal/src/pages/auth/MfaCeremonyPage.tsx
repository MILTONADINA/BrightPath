/**
 * Feature 42 FR-001 / FR-010 / Screen Requirements "MFA": the public
 * /auth/mfa page, reached when any request answers MFA_REQUIRED (a full
 * reload). It mounts the sign-in two-step step, which lists the session's own
 * active factor references through the cookie-session route:
 * - with an active factor, it asks for a code from that authenticator;
 * - with none, it runs TOTP enrolment through MfaCeremonyPanel.
 * Both run only through the NestJS cookie-session ceremonies (INV-SEC-075).
 * No SMS or email fallback; the operator-assisted reset path is text only.
 *
 * Until 2026-11-19 this page always started enrolment with no known factor,
 * so a returning admin whose session was redirected here could never answer
 * a challenge (enrolment of a second factor rightly requires elevation).
 *
 * Legacy and unavailable modes render nothing.
 */
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import { SignInMfaStep } from "@/components/auth-ceremonies/mfa/SignInMfaStep";
import { webSessionLogout } from "@/lib/api/auth/web-session";
import { clearMfaRequired } from "@/lib/web-session/mfa-requirement";
import { isBffSessionMode } from "@/lib/web-session/session-mode";

export default function MfaCeremonyPage() {
  const navigate = useNavigate();
  if (!isBffSessionMode()) return null;
  return (
    // The same card as the sign-in page's two-step step: the step carries the one heading.
    <Box sx={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", p: { xs: 2, sm: 3 } }}>
      <Paper elevation={3} sx={{ width: "100%", maxWidth: 480, p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <SignInMfaStep
          onElevated={() => {
            clearMfaRequired();
            // A full reload re-reads the live principal; /auth forwards to the role home.
            window.location.assign("/auth");
          }}
          onCancel={() => {
            clearMfaRequired();
            void webSessionLogout()
              .catch(() => undefined)
              .finally(() => { void navigate("/auth", { replace: true }); });
          }}
        />
      </Paper>
    </Box>
  );
}
