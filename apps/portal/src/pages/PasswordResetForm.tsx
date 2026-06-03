import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";

export function RedirectMessage() {
  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        p: 3,
        bgcolor: "background.default",
      }}
    >
      <Paper
        elevation={3}
        sx={{ width: "100%", maxWidth: 440, p: 4, borderRadius: 3, textAlign: "center" }}
      >
        <CircularProgress size={48} sx={{ color: "text.primary", mb: 2 }} />
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
          Already Logged In
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Redirecting you to your dashboard...
        </Typography>
      </Paper>
    </Box>
  );
}

interface PasswordResetFormProps {
  resetEmail: string;
  setResetEmail: (email: string) => void;
  isResettingPassword: boolean;
  handlePasswordReset: (e: React.FormEvent) => void;
  onBack: () => void;
}

export function PasswordResetForm({
  resetEmail,
  setResetEmail,
  isResettingPassword,
  handlePasswordReset,
  onBack,
}: PasswordResetFormProps) {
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
            Reset Password
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enter your email to receive a password reset link
          </Typography>
        </Box>

        <Box
          component="form"
          onSubmit={handlePasswordReset}
          noValidate
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <TextField
            id="reset-email"
            label="Email address"
            type="email"
            placeholder="your.email@school.edu"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            required
            fullWidth
            size="small"
            inputProps={{ autoComplete: "email" }}
          />

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={isResettingPassword}
            sx={{ height: 44, fontWeight: 600, textTransform: "none" }}
          >
            {isResettingPassword && (
              <CircularProgress size={18} sx={{ mr: 1, color: "inherit" }} />
            )}
            Send Reset Link
          </Button>

          <Button
            type="button"
            variant="outlined"
            fullWidth
            onClick={onBack}
            sx={{ height: 44, textTransform: "none" }}
          >
            Back to Login
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
