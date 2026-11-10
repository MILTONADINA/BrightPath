import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import { SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE } from "@/lib/auth/self-serve-signup";

/** Shown in place of any self-serve sign-up form while the BFF is the session transport. */
export function SelfServeSignupUnavailable() {
  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
        bgcolor: "background.default",
      }}
    >
      <Paper
        elevation={0}
        sx={{ maxWidth: 520, p: { xs: 3, sm: 4 }, borderRadius: 3, border: "1px solid rgba(0,0,0,0.08)" }}
      >
        <Typography variant="h5" component="h1" gutterBottom>
          Sign-up is not available
        </Typography>
        <Typography variant="body1" sx={{ mb: 2 }}>
          {SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE}
        </Typography>
        <Link component={RouterLink} to="/auth">
          Sign in
        </Link>
      </Paper>
    </Box>
  );
}
