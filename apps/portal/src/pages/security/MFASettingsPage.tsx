/**
 * MFA Settings Page
 * Configure multi-factor authentication settings
 */

import { useState } from "react";

import SecurityIcon from "@mui/icons-material/Security";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMFASettings } from "@/hooks/useMFASettings";
import { CeremonyUnavailableNotice } from "@/components/auth/CeremonyUnavailable";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import Box from "@mui/material/Box";

export default function MFASettingsPage() {
  const {
    settings,
    isLoading,
    isError,
    error,
    refetch,
    isSuccess,
    setupMFA,
    enableMFA,
    verifyMFA,
    disableMFA,
    isVerifying,
    isDisabling,
  } = useMFASettings();
  // INV-SEC-030: starting, removing or replacing a second factor is refused for
  // a web session (verification of an enrolled factor still works).
  const enrolmentRefused = isBffWebSessionMode();
  const [code, setCode] = useState("");
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [enrollment, setEnrollment] = useState<{ secret?: string; qrCode?: string; backupCodes?: string[] } | null>(null);

  const handleSetup = () => {
    setupMFA({ method: "totp" }, { onSuccess: (data) => setEnrollment(data) });
  };

  const handleDisableMFA = () => {
    const proof = disableCode.trim();
    if (!proof) return;
    verifyMFA(proof, {
      onSuccess: () => disableMFA(undefined, { onSuccess: () => {
        setEnrollment(null);
        setDisableCode("");
        setDisableOpen(false);
      } }),
    });
  };

  const handleEnableMFA = () => {
    if (code.length !== 6) return;
    enableMFA(code);
    setCode("");
  };

  const handleVerifySession = () => {
    if (code.length !== 6) return;
    verifyMFA(code);
    setCode("");
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  if (isError || !isSuccess) {
    return (
      <ErrorState
        error={error}
        title="MFA status unavailable"
        message="Your MFA status could not be established. Setup and disable actions are paused until it is loaded."
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="MFA Settings" description="Configure two-factor authentication" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Badge className={settings?.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
              {settings?.enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Method</CardTitle>
            {settings?.method === "totp" ? <VpnKeyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} /> : <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />}
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, textTransform: 'capitalize' }}>{settings?.method || "Not Set"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Security</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>{settings?.enabled ? "Protected" : "Unprotected"}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ maxWidth: 480 }}>
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <VpnKeyIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              <CardTitle>Authenticator App</CardTitle>
            </Box>
            <CardDescription>Use Google Authenticator or similar</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleSetup} disabled={settings?.enabled || !isSuccess || enrolmentRefused} sx={{ width: '100%' }}>
              {settings?.enabled ? "Currently Active" : "Setup TOTP"}
            </Button>
            {enrolmentRefused && (
              <Box sx={{ mt: 2 }}>
                <CeremonyUnavailableNotice ceremony="mfa" />
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {enrollment && !settings?.verified && (
        <Card>
          <CardHeader>
            <CardTitle>Finish Setup</CardTitle>
            <CardDescription>Add this account to your authenticator app, then enter a code below to activate MFA.</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {enrollment.qrCode && (
              <Box component="img" src={enrollment.qrCode} alt="MFA QR code" sx={{ width: 180, height: 180, alignSelf: 'center' }} />
            )}
            {enrollment.secret && (
              <Box>
                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Secret key</Box>
                <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', p: 1, mt: 0.5, bgcolor: 'action.hover', borderRadius: 1, wordBreak: 'break-all' }}>{enrollment.secret}</Box>
              </Box>
            )}
            {enrollment.backupCodes && enrollment.backupCodes.length > 0 && (
              <Box>
                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Backup codes — save these; each works once</Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 0.5, fontFamily: 'monospace', fontSize: '0.875rem', p: 1, mt: 0.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                  {enrollment.backupCodes.map((c) => (<Box component="span" key={c}>{c}</Box>))}
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {settings && (
        <Card>
          <CardHeader><CardTitle>Current Configuration</CardTitle></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Method</Box><Box component="span" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{settings.method}</Box></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Status</Box><Badge className={settings.enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>{settings.enabled ? "Enabled" : "Disabled"}</Badge></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Verified</Box><span>{settings.verified ? "Yes" : "No"}</span></Box>
            {settings.enabled && !settings.verified && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                <TextField
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  label="Authenticator code"
                  placeholder="6-digit code"
                  size="small"
                  inputProps={{ inputMode: 'numeric', maxLength: 6, 'aria-label': 'authenticator-code' }}
                  fullWidth
                />
                <Button onClick={handleEnableMFA} disabled={code.length !== 6}>Enable MFA</Button>
              </Box>
            )}
            {settings.enabled && settings.verified && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                <TextField
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  label="Authenticator code"
                  placeholder="6-digit code"
                  size="small"
                  inputProps={{ inputMode: 'numeric', maxLength: 6, 'aria-label': 'session-authenticator-code' }}
                  fullWidth
                />
                <Button onClick={handleVerifySession} disabled={code.length !== 6}>Verify current session</Button>
              </Box>
            )}
            {settings.enabled && !enrolmentRefused && (
              <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                <Button variant="destructive" onClick={() => setDisableOpen(true)} sx={{ flex: 1 }}>Disable MFA</Button>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
      <AlertDialog open={disableOpen} onOpenChange={(open) => {
        setDisableOpen(open);
        if (!open) setDisableCode("");
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Verify before disabling MFA</AlertDialogTitle>
            <AlertDialogDescription>
              Enter a current authenticator code or a single-use backup code. This proves the current session before MFA is disabled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <TextField
            value={disableCode}
            onChange={(event) => setDisableCode(event.target.value.slice(0, 20))}
            label="Authenticator or backup code"
            inputProps={{ maxLength: 20, 'aria-label': 'disable-mfa-code' }}
            autoComplete="one-time-code"
            fullWidth
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button onClick={handleDisableMFA} disabled={!disableCode.trim() || isVerifying || isDisabling}>
              Verify and disable
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
