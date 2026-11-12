import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import BlockIcon from "@mui/icons-material/Block";

/**
 * Google SSO setup page - feature 42 FR-002 / OWNER-IDENTITY-001.
 *
 * The former "Test Google Sign-In" button called
 * `supabase.auth.signInWithOAuth` from browser code: direct provider Auth that
 * ADR-005 forbids and a named release blocker. OAuth is off for the portal, so
 * this page now states that honestly and offers no sign-in action. A future
 * Google ceremony must be NestJS-mediated and enabled by an approved release
 * profile before any button returns here.
 */
export default function GoogleSSOSetup() {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Google SSO Integration
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Single sign-on with Google
        </Typography>
      </Box>

      <Alert severity="info" icon={<BlockIcon fontSize="inherit" />} role="status">
        Social sign-in is turned off for this portal. Staff sign in with their school email
        address and password.
      </Alert>

      <Card variant="outlined">
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography variant="h6" component="h2">
            Why there is no sign-in button
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Portal sign-in runs only through BrightPath&apos;s own server session. Google sign-in
            will be offered here only after it is available through that session and approved
            for this release.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
