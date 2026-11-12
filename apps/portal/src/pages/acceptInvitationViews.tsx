import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

export function AcceptInvitationLoading() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={32} sx={{ color: 'primary.main' }} />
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
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
            <ErrorIcon sx={{ height: 20, width: 20 }} />
            {title ?? (isExpired ? "Invitation Expired" : "Invalid Invitation")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>

          {isExpired && (
            <Box sx={{ mt: 3, p: 2.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box component="h3" sx={{ fontWeight: 600, fontSize: '0.9375rem', mb: 1 }}>
                Need a new invitation?
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2, lineHeight: 1.6 }}>
                Contact your school administrator to request a new invitation link.
                They can resend it from the staff management section of the admin portal.
              </Box>
              <Button
                variant="outline"
                sx={{ width: '100%', fontSize: '0.875rem', minHeight: '44px' }}
                onClick={() => onNavigate("/contact")}
              >
                Contact Support
              </Button>
            </Box>
          )}

          {showSignIn && (
            <Button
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
