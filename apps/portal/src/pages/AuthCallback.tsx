import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/**
 * Former OAuth callback. OAuth sign-in is OFF in release 1 (O-05-1, FR-016)
 * and every credential ceremony is NestJS-mediated (FR-011, ADR-005), so this
 * page has no success path: it never reads a provider session, code or token
 * from the URL. Any query or fragment is stripped from history before the
 * user is sent back to sign-in.
 */
export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    window.history.replaceState({}, document.title, window.location.pathname);
    void navigate("/auth", { replace: true }); // navigate never rejects
  }, [navigate]);

  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <Box sx={{ textAlign: "center", p: 4, bgcolor: "background.paper", borderRadius: 2, boxShadow: 3, maxWidth: "28rem" }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
          This sign-in option is not available
        </Typography>
        <Typography color="text.secondary">Returning you to sign in...</Typography>
      </Box>
    </Box>
  );
}
