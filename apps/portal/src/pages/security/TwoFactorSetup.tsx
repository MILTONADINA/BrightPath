import { useMemo, useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import SecurityIcon from "@mui/icons-material/Security";
import { useMFA, type MFAMethod } from "@/hooks/useMFA";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

/**
 * Standalone account-security page for app-based (TOTP) two-factor auth.
 *
 * Wired to the hardened MFA backend via the useMFA() hook
 * (/security/mfa/:userId/{methods,verify,...}) rather than the legacy
 * /security/2fa/* routes, of which only `disable` was ever implemented —
 * leaving this page able to turn 2FA OFF but never ON (R9-33). The enable
 * flow is now functional: add an authenticator method, then verify a code to
 * activate it.
 */
export default function TwoFactorSetup() {
  const { methods, setupMFA, verifyMFA, removeMFA, isSettingUp, isVerifying, isRemoving } = useMFA();
  const [verificationCode, setVerificationCode] = useState("");
  const [pending, setPending] = useState<MFAMethod | null>(null);

  const totpMethod = useMemo(
    () => methods.find((m) => m.method === "totp"),
    [methods],
  );
  const isEnabled = !!totpMethod?.is_verified;

  const handleEnable = () => {
    setupMFA(
      { method: "totp" },
      { onSuccess: (data: MFAMethod) => setPending(data) },
    );
  };

  const handleVerify = () => {
    const id = pending?.id ?? totpMethod?.id;
    if (!id || verificationCode.length !== 6) return;
    verifyMFA(
      { id, code: verificationCode },
      {
        onSuccess: () => {
          setVerificationCode("");
          setPending(null);
        },
      },
    );
  };

  const handleDisable = () => {
    const id = totpMethod?.id ?? pending?.id;
    if (id) {
      removeMFA(id);
      setPending(null);
      setVerificationCode("");
    }
  };

  const showVerifyStep = !isEnabled && (pending !== null || (totpMethod !== undefined && !totpMethod.is_verified));

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 32, width: 32 }} />
          Two-Factor Authentication
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Add an extra layer of security to your account</Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            2FA Status
            {isEnabled ? (
              <Badge variant="default" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CheckIcon sx={{ height: 12, width: 12 }} />
                Enabled
              </Badge>
            ) : (
              <Badge variant="secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CloseIcon sx={{ height: 12, width: 12 }} />
                Disabled
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Two-factor authentication adds an additional layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {!isEnabled && !showVerifyStep && (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="h3" sx={{ fontWeight: 500 }}>Enable Two-Factor Authentication</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  You'll need an authenticator app like Google Authenticator or Authy to complete setup.
                </Box>
              </Box>
              <Button onClick={handleEnable} disabled={isSettingUp}>
                {isSettingUp ? "Setting up…" : "Enable 2FA"}
              </Button>
            </>
          )}

          {showVerifyStep && (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="h3" sx={{ fontWeight: 500 }}>Verify Your Authenticator</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Add the secret below to your authenticator app, then enter the 6-digit code it generates.
                </Box>
                {pending?.secret && (
                  <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', p: 1, bgcolor: 'action.hover', borderRadius: 1, wordBreak: 'break-all' }}>
                    {pending.secret}
                  </Box>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Verification Code</Label>
                <Input
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                />
              </Box>
              <Button onClick={handleVerify} disabled={verificationCode.length !== 6 || isVerifying}>
                {isVerifying ? "Verifying…" : "Verify & Activate"}
              </Button>
            </>
          )}

          {isEnabled && (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="h3" sx={{ fontWeight: 500 }}>Authenticator App Active</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Your account is protected by an authenticator app. Disable it only if you no longer have access to the device.
                </Box>
              </Box>
              <Button variant="destructive" onClick={handleDisable} disabled={isRemoving}>
                {isRemoving ? "Disabling…" : "Disable 2FA"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
