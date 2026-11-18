/**
 * Shared legacy invitation views. O-21-2 / DC-3: no resend exists; an expired
 * link is replaced by a new identity invitation (FR-020).
 */
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { Alert, Box, Button, Card, CardContent, CardHeader, Typography } from "@mui/material";
import {
  GENERIC_INVALID_INVITATION_MESSAGE,
  GENERIC_INVALID_INVITATION_TITLE,
} from "./acceptInvitationViews.helpers";

export function AcceptInvitationLoading() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardContent
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}
          role="status"
          aria-live="polite"
        >
          <CircularProgress size={32} sx={{ color: 'primary.main' }} aria-label="Checking invitation" />
        </CardContent>
      </Card>
    </Box>
  );
}

interface ErrorViewProps {
  /** Defaults to the one generic invalid-link message (FR-009). */
  error?: string;
  onNavigate: (path: string) => void;
  title?: string;
  showSignIn?: boolean;
  /** Show the "ask for a new invitation" guidance (every invalid-link cause). */
  showRequestNew?: boolean;
  onRetry?: () => void;
}

/**
 * Feature 96 (FR-009, US-96.3): one view for every invalid-link cause. There is
 * deliberately no expired/revoked variant — the guidance to ask for a new
 * invitation is shown for all of them.
 */
export function AcceptInvitationError({
  error = GENERIC_INVALID_INVITATION_MESSAGE,
  onNavigate,
  title = GENERIC_INVALID_INVITATION_TITLE,
  showSignIn = true,
  showRequestNew = true,
  onRetry,
}: ErrorViewProps) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader
          disableTypography
          title={
            <Typography
              component="h1"
              variant="h6"
              sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}
            >
              <ErrorIcon sx={{ height: 20, width: 20 }} aria-hidden />
              {title}
            </Typography>
          }
        />
        <CardContent>
          <Alert severity="error" role="alert">{error}</Alert>

          {showRequestNew && (
            <Box sx={{ mt: 3, p: 2.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Typography component="h2" sx={{ fontWeight: 600, fontSize: '0.9375rem', mb: 1 }}>
                Need a new invitation?
              </Typography>
              <Typography component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2, lineHeight: 1.6 }}>
                Contact your school administrator to request a new invitation. An
                expired link cannot be resent; they issue a new invitation instead.
              </Typography>
              <Button
                variant="outlined"
                sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
                onClick={() => onNavigate("/contact")}
              >
                Contact Support
              </Button>
            </Box>
          )}

          {onRetry && (
            <Button variant="outlined" sx={{ width: '100%', mt: 2, minHeight: '44px' }} onClick={onRetry}>
              Try again
            </Button>
          )}

          {showSignIn && (
            <Button
              variant="contained"
              sx={{ width: '100%', mt: 2, minHeight: '44px' }}
              onClick={() => onNavigate("/auth")}
            >
              Go to sign in
            </Button>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
