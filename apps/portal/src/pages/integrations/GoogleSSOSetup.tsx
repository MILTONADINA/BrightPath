/**
 * Google SSO setup — FR-009 / FR-016 / US-05.7 (O-05-1).
 *
 * OAuth sign-in is off in release 1: there is no approved provider, redirect
 * set or profile cell, so this page renders no sign-in or setup control and
 * makes no provider call. Any later enablement needs an accepted ADR
 * superseding SECURITY_SPEC 1.6 and its own profile cells (O-05-1).
 */
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export const OAUTH_NOT_AVAILABLE_NOTICE =
  "Signing in with an external account is not available. Staff sign in with their email and password.";

export default function GoogleSSOSetup() {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
        External sign-in
      </Typography>
      <Alert severity="info" role="status">
        {OAUTH_NOT_AVAILABLE_NOTICE}
      </Alert>
    </Box>
  );
}
