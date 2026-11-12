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
import { useToast } from "@/hooks/useToast";
import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { ceremonyUnavailable } from "@/lib/bff/web-session/provider-ceremony";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";

/**
 * Resume Signup — simple recovery page for users who started signing up
 * but didn't finish. Lets them look up by email and either sign in
 * (if account exists) or start fresh.
 */
export default function ResumeSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const prefillEmail = searchParams.get("email") || "";

  const [email, setEmail] = useState(prefillEmail);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address");
      return;
    }

    setIsLoading(true);

    try {
      // Try to send a password reset — this works whether the account
      // exists or not (Supabase doesn't leak account existence)
      // FR-005: no BFF password-reset ceremony yet; BFF mode fails closed.
      const { error: resetError } = isBffSessionMode()
        ? ceremonyUnavailable("password-reset")
        : await supabase.auth.resetPasswordForEmail(trimmed, {
            redirectTo: `${window.location.origin}/reset-password`,
          });

      if (resetError) throw resetError;

      toast({
        title: "Check Your Email",
        description: "If an account exists for this email, you'll receive a sign-in link.",
      });

      // After sending, redirect to auth page
      setTimeout(() => {
        void navigate("/auth", { state: { email: trimmed } }); // navigate result is handled by the router
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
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

        {/* Form */}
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
          <Button
            variant="text"
            fullWidth
            onClick={() => { void navigate("/school-admin/signup"); /* navigate result is handled by the router */ }}
            sx={{ textTransform: "none" }}
          >
            Start a New Registration
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
