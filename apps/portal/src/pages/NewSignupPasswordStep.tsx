/**
 * New Signup Password Creation Step
 * Password creation form shown after email verification
 */

import CircularProgress from "@mui/material/CircularProgress";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/auth/PasswordInput";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

interface NewSignupPasswordStepProps {
  password: string;
  onPasswordChange: (v: string) => void;
  confirmPassword: string;
  onConfirmPasswordChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isLoading: boolean;
}

export function NewSignupPasswordStep({
  password,
  onPasswordChange,
  confirmPassword,
  onConfirmPasswordChange,
  onSubmit,
  isLoading,
}: NewSignupPasswordStepProps) {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 2, background: (theme) => `linear-gradient(to bottom right, ${alpha(theme.palette.primary.main, 0.05)}, ${theme.palette.background.default}, ${alpha(theme.palette.secondary.main, 0.05)})` }}>
      <Card sx={{ maxWidth: 'md', width: '100%' }}>
        <CardHeader sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: '9999px', bgcolor: 'primary.light', opacity: 0.1 }}>
              <PersonAddIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            </Box>
          </Box>
          <CardTitle sx={{ fontSize: '1.5rem' }}>Create Your Password</CardTitle>
          <CardDescription>
            Choose a strong password to secure your account
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <PasswordInput
              id="password"
              label="Password *"
              value={password}
              onChange={onPasswordChange}
              placeholder="At least 8 characters"
              required
              showStrength={true}
            />

            <PasswordInput
              id="confirmPassword"
              label="Confirm Password *"
              value={confirmPassword}
              onChange={onConfirmPasswordChange}
              placeholder="Re-enter your password"
              required
              showStrength={false}
              matchValue={password}
              showMatchIndicator={true}
            />

            <Button
              type="submit"
              sx={{ width: '100%' }}
              disabled={isLoading || !password || !confirmPassword}
            >
              {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              {isLoading ? "Creating..." : "Create Password"}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
