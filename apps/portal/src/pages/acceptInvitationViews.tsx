import type { FormEvent, ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ErrorIcon from "@mui/icons-material/Error";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import type { ValidationErrors } from "./acceptInvitationHelpers";

function Shell({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 560 }}>{children}</Card>
    </Box>
  );
}

export function AcceptInvitationLoading() {
  return (
    <Shell>
      <CardContent sx={{ display: "flex", alignItems: "center", justifyContent: "center", py: 6 }}>
        <CircularProgress size={32} aria-label="Loading invitation" />
      </CardContent>
    </Shell>
  );
}

interface ErrorViewProps {
  error: string;
  onNavigate: (path: string) => void;
  title?: string;
  showSignIn?: boolean;
}

/** Deterministic refusal: no retry loop, no hint about whether an account exists. */
export function AcceptInvitationError({ error, onNavigate, title, showSignIn = true }: ErrorViewProps) {
  return (
    <Shell>
      <CardHeader
        avatar={<ErrorIcon color="error" />}
        title={<Typography variant="h6" color="error">{title ?? "Invitation unavailable"}</Typography>}
      />
      <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Alert severity="error">{error}</Alert>
        {showSignIn && (
          <Button variant="contained" sx={{ minHeight: 44 }} onClick={() => onNavigate("/auth")}>
            Go to sign in
          </Button>
        )}
      </CardContent>
    </Shell>
  );
}

interface SummaryProps {
  role: string;
  displayName: string;
  email: string;
  username: string;
  children: ReactNode;
}

export function InvitationSummary({ role, displayName, email, username, children }: SummaryProps) {
  const rows: Array<[string, string]> = [
    ["Name", displayName],
    ["Email", email],
    ["Username", username],
  ];
  return (
    <Shell>
      <CardHeader
        avatar={<CheckCircleIcon color="success" />}
        title={<Typography variant="h6">Complete your account setup</Typography>}
        subheader={`You've been invited to join as ${role.replace(/_/g, " ")}`}
      />
      <CardContent>
        <Box component="dl" sx={{ m: 0, mb: 3, p: 2, bgcolor: "action.hover", borderRadius: 2, display: "grid", gap: 1 }}>
          {rows.map(([label, value]) => (
            <Box key={label}>
              <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
              <Typography component="dd" sx={{ m: 0, fontWeight: 500 }}>{value}</Typography>
            </Box>
          ))}
        </Box>
        {children}
      </CardContent>
    </Shell>
  );
}

interface CredentialFormProps {
  /** "setup": the holder sets the initial password from the setup link. */
  mode: "setup" | "sign_in";
  password: string;
  confirmPassword: string;
  errors: ValidationErrors;
  formError: string | null;
  submitting: boolean;
  onPassword: (value: string) => void;
  onConfirmPassword: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function InvitationCredentialForm(props: CredentialFormProps) {
  const setup = props.mode === "setup";
  return (
    <Box component="form" noValidate onSubmit={props.onSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {!setup && (
        <Alert severity="info">
          Set your password with the one-time setup link we emailed you, then sign in here to accept
          this invitation. If you already have a BrightPath account, sign in with its password.
        </Alert>
      )}
      {props.formError && <Alert severity="error" role="alert">{props.formError}</Alert>}
      <TextField
        id="password"
        type="password"
        label={setup ? "Create password" : "Password"}
        autoComplete={setup ? "new-password" : "current-password"}
        value={props.password}
        onChange={(e) => props.onPassword(e.target.value)}
        required
        error={!!props.errors.password}
        helperText={props.errors.password || undefined}
      />
      {setup && (
        <TextField
          id="confirmPassword"
          type="password"
          label="Confirm password"
          autoComplete="new-password"
          value={props.confirmPassword}
          onChange={(e) => props.onConfirmPassword(e.target.value)}
          required
          error={!!props.errors.confirmPassword}
          helperText={props.errors.confirmPassword || undefined}
        />
      )}
      <Button type="submit" variant="contained" disabled={props.submitting} sx={{ minHeight: 44 }}>
        {props.submitting ? (
          <>
            <CircularProgress size={16} sx={{ mr: 1 }} />
            {setup ? "Setting up your account..." : "Signing in..."}
          </>
        ) : setup ? (
          "Set password & accept invitation"
        ) : (
          "Sign in & accept invitation"
        )}
      </Button>
    </Box>
  );
}
