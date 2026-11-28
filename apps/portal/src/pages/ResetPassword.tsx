import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
// The BFF ceremony DTOs take intent_id as a bare UUID v4 (@IsUUID('4')), never the prefixed web-session id.
import { newIntentId } from "@/lib/web-session/bff-session-http";
import {
  ceremonyFailureCopy,
  completeLinkCeremony,
} from "@/lib/web-session/bff-ceremonies-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/useToast";
import { PasswordInput } from "@/components/auth/PasswordInput";
import Box from "@mui/material/Box";

/**
 * FR-011 / FR-003: recovery and initial setup complete through the NestJS BFF
 * ceremony client (POST /api/v1/auth/web-session/recovery/complete |
 * /setup/complete), never the legacy recovery controller. The single-use token
 * arrives in the URL fragment (never sent to a server or logged), is read once
 * and stripped from history. No browser provider session is created, and no
 * client composition rule is invented: the provider policy is authoritative.
 */
function readLinkToken(): { token: string; purpose: "recovery" | "setup" } | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const token = params.get("token");
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const purpose = params.get("purpose") === "setup" ? "setup" : "recovery";
  return { token, purpose };
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [link, setLink] = useState<{ token: string; purpose: "recovery" | "setup" } | null>(null);
  // One intent per page visit: a lost response is retried with the same id.
  const [intentId] = useState(newIntentId);

  useEffect(() => {
    const found = readLinkToken();
    window.history.replaceState({}, document.title, window.location.pathname);
    if (!found) {
      toast({
        title: "Invalid Reset Link",
        description: "A valid password link is required",
        variant: "destructive"
      });
      void navigate("/auth"); // void: navigate does not reject
      return;
    }
    setLink(found);
  }, [navigate, toast]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link) return;
    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please ensure both password fields are identical",
        variant: "destructive"
      });
      return;
    }
    setIsLoading(true);
    try {
      // The password is sent exactly as typed (no trim, no truncation).
      const result = await completeLinkCeremony(link.purpose, link.token, newPassword, undefined, intentId);
      if (!result.ok) {
        toast({
          title: "Error",
          description: ceremonyFailureCopy(result.failure),
          variant: "destructive"
        });
        return;
      }
      toast({
        title: "Password Saved",
        description: "Sign in with your new password"
      });
      void navigate("/auth"); // void: navigate does not reject
    } catch {
      toast({
        title: "Error",
        description: "This request could not be completed. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!link) {
    return null;
  }

  return (
    <Box sx={{ p: { sm: 2 }, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 }, textAlign: 'center' }}>
          <Box sx={{ width: { xs: '64px', sm: 48 }, height: { xs: '64px', sm: 48 }, mb: { xs: 1.5, sm: 1 }, mx: 'auto', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light' }}>
            <SchoolIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: { sm: '1.5rem' } }}>Reset Your Password</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '1rem' } }}>
            Enter your new password below
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Box component="form" onSubmit={(e) => { void handleResetPassword(e); }} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <PasswordInput
                id="new-password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={setNewPassword}
                required
                showStrength={true}
                label="New Password"
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <Label htmlFor="confirm-password" sx={{ fontSize: { sm: '0.875rem' } }}>Confirm Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                sx={{ fontSize: { sm: '1rem' }, minHeight: { sm: '44px' } }}
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'error.main' }}>
                  Passwords do not match
                </Box>
              )}
            </Box>

            <Button type="submit" sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} disabled={isLoading}>
              {isLoading && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
              Reset Password
            </Button>

            <Box sx={{ textAlign: 'center' }}>
              <Button
                type="button"
                variant="link"
                sx={{ fontSize: { sm: '0.875rem' } }}
                onClick={() => { void navigate("/auth"); }}
              >
                Back to login
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
