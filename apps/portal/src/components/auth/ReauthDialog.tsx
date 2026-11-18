/**
 * Re-authentication Dialog — "Confirm it is you" (feature 82, FR-007 / US-82.3)
 *
 * Focus-trapped, labelled MUI dialog for server-side step-up. The only
 * confirmation offered is the provider-backed method (password re-auth, or the
 * provider MFA ceremony). A local biometric/device unlock is never offered as
 * the confirmation: only the server decides whether an elevation is fresh.
 * On success the dialog closes and the user retries their action; nothing is
 * replayed automatically.
 */

import { useId, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import LockIcon from "@mui/icons-material/Lock";

export type ReauthMethod = "password" | "mfa";

interface ReauthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReauth: (password: string) => Promise<{ success: boolean; error?: string }>;
  /** Provider MFA ceremony entry point; shown only when method is "mfa". */
  onStartMfa?: () => void;
  method?: ReauthMethod;
  /** Opaque server correlation id for support; never a resource id. */
  correlationId?: string | null;
  entityType?: string;
  onConfirmed?: () => void;
}

export function ReauthDialog({
  open,
  onOpenChange,
  onReauth,
  onStartMfa,
  method = "password",
  correlationId,
  entityType,
  onConfirmed,
}: ReauthDialogProps) {
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;
  const passwordId = `${baseId}-password`;

  const close = () => {
    if (isSubmitting) return;
    setPassword("");
    setError("");
    onOpenChange(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const result = await onReauth(password);
      if (result.success) {
        setPassword("");
        onOpenChange(false);
        onConfirmed?.();
      } else {
        setError(result.error || "We could not confirm it is you. Try again.");
      }
    } catch {
      setError("We could not confirm it is you. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id={titleId} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <LockIcon aria-hidden sx={{ height: 20, width: 20, color: "warning.main" }} />
        Confirm it is you
      </DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>
          {method === "mfa"
            ? "This action needs a current two-step verification. Complete it with your sign-in provider, then try the action again."
            : "This action needs a fresh confirmation. Enter your password, then try the action again."}
          {entityType && (
            <Box component="span" sx={{ display: "block", mt: 1, fontSize: "0.875rem" }}>
              Accessing: <Box component="span" sx={{ fontWeight: 500 }}>{entityType.replace(/_/g, " ")}</Box>
            </Box>
          )}
        </DialogContentText>

        {error && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        {method === "password" && (
          <Box
            component="form"
            id={`${baseId}-form`}
            onSubmit={(e) => { void handleSubmit(e); }}
            sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}
          >
            <TextField
              id={passwordId}
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
              disabled={isSubmitting}
              fullWidth
            />
          </Box>
        )}

        {correlationId && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
            Reference: {correlationId}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={close} disabled={isSubmitting}>
          Cancel
        </Button>
        {method === "password" ? (
          <Button
            type="submit"
            form={`${baseId}-form`}
            variant="contained"
            disabled={isSubmitting || !password}
          >
            {isSubmitting ? "Confirming..." : "Confirm"}
          </Button>
        ) : (
          <Button variant="contained" onClick={onStartMfa} disabled={!onStartMfa} autoFocus>
            Continue to two-step verification
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
