/**
 * Shared legacy invitation views. O-21-2 / DC-3: no resend exists; an expired
 * link is replaced by a new identity invitation (FR-020).
 */
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Typography from "@mui/material/Typography";

export function AcceptInvitationLoading() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={32} sx={{ color: 'primary.main' }} aria-label="Loading invitation" />
        </CardContent>
      </Card>
    </Box>
  );
}

interface ErrorViewProps {
  error: string;
  isExpired: boolean;
  onNavigate: (path: string) => void;
  title?: string;
  showSignIn?: boolean;
}

export function AcceptInvitationError({
  error,
  isExpired,
  onNavigate,
  title,
  showSignIn = true,
}: ErrorViewProps) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card component="main" sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader
          disableTypography
          title={
            <Typography variant="h6" component="h1" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <ErrorIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
              {title ?? (isExpired ? "Invitation Expired" : "Invalid Invitation")}
            </Typography>
          }
        />
        <CardContent>
          <Alert severity="error" role="alert">
            {error}
          </Alert>

          {isExpired && (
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
                fullWidth
                sx={{ fontSize: '0.875rem', minHeight: 48 }}
                onClick={() => onNavigate("/contact")}
              >
                Contact Support
              </Button>
            </Box>
          )}

          {showSignIn && (
            <Button
              variant="contained"
              fullWidth
              sx={{ mt: 2, minHeight: 48 }}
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
