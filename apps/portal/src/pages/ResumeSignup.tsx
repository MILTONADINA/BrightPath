import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import SchoolIcon from "@mui/icons-material/School";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import { startRecovery } from "@/lib/web-session/bff-ceremonies-client";

/**
 * Resume Signup — recovery entry for users who started but did not finish.
 *
 * FR-003 / US-05.3: the request goes through the NestJS BFF ceremony
 * (`POST /auth/web-session/recovery/start`, bff-ceremonies-client); the browser
 * never calls the provider and never chooses the link target. The confirmation
 * is identical whether or not the mailbox has an account. Self-service sign-up
 * is off in release 1 (OWNER-IDENTITY-001), so no "start a new registration"
 * control renders.
 */
export const RECOVERY_CONFIRMATION =
  "If an account uses this address, a sign-in link is on its way. Check your email.";
const RECOVERY_UNAVAILABLE = "This request could not be completed. Please try again shortly.";
export default function ResumeSignup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillEmail = searchParams.get("email") || "";

  const [email, setEmail] = useState(prefillEmail);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address");
      return;
    }

    setIsLoading(true);
    try {
      const outcome = await startRecovery(trimmed);
      // Identity-opaque: a throttled or refused answer shows the same
      // confirmation as success; only a real outage shows "try again".
      if (!outcome.ok && (outcome.failure === "degraded" || outcome.failure === "offline")) {
        setError(RECOVERY_UNAVAILABLE);
      } else {
        setConfirmed(true);
      }
    } catch {
      setError(RECOVERY_UNAVAILABLE);
    } finally {
      setIsLoading(false);
    }
  };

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
        elevation={3}
        sx={{ width: "100%", maxWidth: 440, p: { xs: 3, sm: 4 }, borderRadius: 3 }}
      >
        {/* Header */}
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <SchoolIcon sx={{ fontSize: 48, color: "text.primary", mb: 1 }} />
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Resume Your Registration
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enter your email and we'll send you a link to sign in
          </Typography>
        </Box>

        {/* Error */}
        {error && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              p: 1.5,
              mb: 2,
              borderRadius: 2,
              bgcolor: "error.light",
              color: "error.dark",
            }}
          >
            <ErrorIcon sx={{ fontSize: 18 }} />
            <Typography variant="body2">{error}</Typography>
          </Box>
        )}

        {confirmed && (
          <Alert severity="info" role="status" aria-live="polite" sx={{ mb: 2 }}>
            {RECOVERY_CONFIRMATION}
          </Alert>
        )}

        {/* Form */}
        {!confirmed && (
        <Box
          component="form"
          onSubmit={(e) => { void handleLookup(e); /* handleLookup catches its own errors */ }}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <TextField
            id="resume-email"
            label="Email address"
            type="email"
            placeholder="your.email@school.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
            size="small"
            inputProps={{ autoComplete: "email" }}
          />

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={isLoading}
            sx={{ height: 44, fontWeight: 600, textTransform: "none" }}
          >
            {isLoading && (
              <CircularProgress size={18} sx={{ mr: 1, color: "inherit" }} />
            )}
            Send Sign-In Link
          </Button>
        </Box>
        )}

        <Divider sx={{ my: 2.5 }}>
          <Typography variant="caption" color="text.secondary">
            Or
          </Typography>
        </Divider>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Button
            variant="outlined"
            fullWidth
            onClick={() => { void navigate("/auth"); /* navigate result is handled by the router */ }}
            sx={{ height: 44, textTransform: "none" }}
          >
            Sign In
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
