/**
 * MFA Settings Page
 * Configure multi-factor authentication settings
 */

import { useState } from "react";

import SecurityIcon from "@mui/icons-material/Security";

import SmartphoneIcon from "@mui/icons-material/Smartphone";
import EmailIcon from "@mui/icons-material/Email";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMFASettings } from "@/hooks/useMFASettings";
import { useStepUpVerification } from "@/hooks/useStepUpVerification";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import Box from "@mui/material/Box";

export default function MFASettingsPage() {

  const { settings, isLoading, setupMFA, enableMFA, verifyMFA, disableMFA } = useMFASettings();
  const { isVerifying, pendingAction, requireVerification, handleVerified, handleCancel } = useStepUpVerification();
  const [code, setCode] = useState("");
  // Enrollment secret/QR/backup codes returned by /enable — shown once so the
  // user can add the account to their authenticator and save recovery codes.
  const [enrollment, setEnrollment] = useState<{ secret?: string; qrCode?: string; backupCodes?: string[] } | null>(null);

  const handleSetup = (method: "totp" | "sms" | "email") => {
    setupMFA({ method }, { onSuccess: (data) => setEnrollment(data) });
  };

  const handleDisableMFA = () => {
    requireVerification("Disable MFA", () => {
      disableMFA();
      setEnrollment(null);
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

  const methodIcons: Record<string, JSX.Element> = {
    totp: <VpnKeyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />,
    sms: <SmartphoneIcon sx={{ height: 16, width: 16, color: 'success.main' }} />,
    email: <EmailIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />,
  };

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
            {methodIcons[settings?.method || ""] || <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />}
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

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <VpnKeyIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              <CardTitle>Authenticator App</CardTitle>
            </Box>
            <CardDescription>Use Google Authenticator or similar</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => handleSetup("totp")} disabled={settings?.method === "totp"} sx={{ width: '100%' }}>
              {settings?.method === "totp" ? "Currently Active" : "Setup TOTP"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SmartphoneIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              <CardTitle>SMS Verification</CardTitle>
            </Box>
            <CardDescription>Receive codes via text message</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => handleSetup("sms")} disabled={settings?.method === "sms"} sx={{ width: '100%' }}>
              {settings?.method === "sms" ? "Currently Active" : "Setup SMS"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <EmailIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
              <CardTitle>Email Verification</CardTitle>
            </Box>
            <CardDescription>Receive codes via email</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => handleSetup("email")} disabled={settings?.method === "email"} sx={{ width: '100%' }}>
              {settings?.method === "email" ? "Currently Active" : "Setup Email"}
            </Button>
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
            {settings.enabled && (
              <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                <Button variant="destructive" onClick={handleDisableMFA} sx={{ flex: 1 }}>Disable MFA</Button>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
      {/* Step-up Verification Dialog */}
      <AlertDialog open={isVerifying} onOpenChange={(open) => !open && handleCancel()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Action</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to {pendingAction?.name}. This is a security-sensitive action.
              Are you sure you want to proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleVerified}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
