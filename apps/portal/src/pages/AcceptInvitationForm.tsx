import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { InvitationData } from "@/lib/api/setup";
import type { ValidationErrors } from "./acceptInvitationHelpers";

interface AcceptInvitationFormProps {
  invitation: InvitationData;
  error: string | null;
  password: string;
  confirmPassword: string;
  validationErrors: ValidationErrors;
  submitting: boolean;
  /** The invited mailbox already has an account: the form signs in instead of creating one. */
  existingAccount: boolean;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onValidationErrorsChange: (errors: ValidationErrors) => void;
  onSubmit: (event: React.FormEvent) => void;
}

/** The invitation details and the password form (extracted to keep the page within its size cap). */
export function AcceptInvitationForm({
  invitation,
  error,
  password,
  confirmPassword,
  validationErrors,
  submitting,
  existingAccount,
  onPasswordChange,
  onConfirmPasswordChange,
  onValidationErrorsChange,
  onSubmit,
}: AcceptInvitationFormProps) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
            Complete Your Account Setup
          </CardTitle>
          <CardDescription>
            You've been invited to join as <strong>{invitation.role.replace('_', ' ')}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Name</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.display_name}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Email</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.email}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Username</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{invitation.username}</Box>
            </div>
          </Box>

          <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="password">
                Create Password <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  onPasswordChange(e.target.value);
                  if (validationErrors.password) {
                    onValidationErrorsChange({ ...validationErrors, password: "" });
                  }
                }}
                placeholder="Minimum 12 characters"
                required
                aria-invalid={!!validationErrors.password}
                aria-describedby={validationErrors.password ? "password-error" : undefined}
              />
              {validationErrors.password && (
                <Box component="p" id="password-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {validationErrors.password}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="confirmPassword">
                Confirm Password <Box component="span" sx={{ color: 'error.main' }}>*</Box>
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  onConfirmPasswordChange(e.target.value);
                  if (validationErrors.confirmPassword) {
                    onValidationErrorsChange({ ...validationErrors, confirmPassword: "" });
                  }
                }}
                placeholder="Re-enter your password"
                required
                aria-invalid={!!validationErrors.confirmPassword}
                aria-describedby={validationErrors.confirmPassword ? "confirmPassword-error" : undefined}
              />
              {validationErrors.confirmPassword && (
                <Box component="p" id="confirmPassword-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {validationErrors.confirmPassword}
                </Box>
              )}
            </Box>

            <Button
              type="submit"
              sx={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Creating Account...
                </>
              ) : (
                existingAccount ? "Sign In & Accept Invitation" : "Accept Invitation & Create Account"
              )}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
