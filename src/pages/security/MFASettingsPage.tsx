/**
 * MFA Settings Page
 * Configure multi-factor authentication settings
 */

import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import EmailIcon from "@mui/icons-material/Email";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import CircularProgress from "@mui/material/CircularProgress";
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
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function MFASettingsPage() {
  const { t } = useTranslation('pages');
  const { settings, isLoading, setupMFA, enableMFA, disableMFA } = useMFASettings();
  const { isVerifying, pendingAction, requireVerification, handleVerified, handleCancel } = useStepUpVerification();

  const handleDisableMFA = (settingsId: string) => {
    requireVerification("Disable MFA", () => {
      disableMFA(settingsId);
    });
  };


  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
            <Badge className={settings?.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
              {settings?.is_enabled ? "Enabled" : "Disabled"}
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
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>{settings?.is_enabled ? "Protected" : "Unprotected"}</Box></CardContent>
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
            <Button onClick={() => setupMFA({ method: "totp" })} disabled={settings?.method === "totp"} sx={{ width: '100%' }}>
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
            <Button onClick={() => setupMFA({ method: "sms" })} disabled={settings?.method === "sms"} sx={{ width: '100%' }}>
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
            <Button onClick={() => setupMFA({ method: "email" })} disabled={settings?.method === "email"} sx={{ width: '100%' }}>
              {settings?.method === "email" ? "Currently Active" : "Setup Email"}
            </Button>
          </CardContent>
        </Card>
      </Box>

      {settings && (
        <Card>
          <CardHeader><CardTitle>Current Configuration</CardTitle></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Method</Box><Box component="span" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{settings.method}</Box></Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Status</Box><Badge className={settings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>{settings.is_enabled ? "Enabled" : "Disabled"}</Badge></Box>
            {settings.phone_number && <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Phone</Box><span>{settings.phone_number}</span></Box>}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>Verified</Box><span>{settings.verified_at ? "Yes" : "No"}</span></Box>
            <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
              {!settings.is_enabled && <Button onClick={() => enableMFA(settings.id)} sx={{ flex: 1 }}>Enable MFA</Button>}
              {settings.is_enabled && <Button variant="destructive" onClick={() => handleDisableMFA(settings.id)} sx={{ flex: 1 }}>Disable MFA</Button>}
            </Box>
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
