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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const methodIcons: Record<string, JSX.Element> = {
    totp: <VpnKeyIcon className="h-4 w-4 text-blue-500" />,
    sms: <SmartphoneIcon className="h-4 w-4 text-green-500" />,
    email: <EmailIcon className="h-4 w-4 text-purple-500" />,
  };

  return (
    <div className="space-y-6">
      <PageHeader title="MFA Settings" description="Configure two-factor authentication" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <SecurityIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <Badge className={settings?.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
              {settings?.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Method</CardTitle>
            {methodIcons[settings?.method || ""] || <SecurityIcon className="h-4 w-4 text-gray-500" />}
          </CardHeader>
          <CardContent><div className="text-xl font-bold capitalize">{settings?.method || "Not Set"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security</CardTitle>
            <SecurityIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">{settings?.is_enabled ? "Protected" : "Unprotected"}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <VpnKeyIcon className="h-5 w-5 text-blue-500" />
              <CardTitle>Authenticator App</CardTitle>
            </div>
            <CardDescription>Use Google Authenticator or similar</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setupMFA({ method: "totp" })} disabled={settings?.method === "totp"} className="w-full">
              {settings?.method === "totp" ? "Currently Active" : "Setup TOTP"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SmartphoneIcon className="h-5 w-5 text-green-500" />
              <CardTitle>SMS Verification</CardTitle>
            </div>
            <CardDescription>Receive codes via text message</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setupMFA({ method: "sms" })} disabled={settings?.method === "sms"} className="w-full">
              {settings?.method === "sms" ? "Currently Active" : "Setup SMS"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <EmailIcon className="h-5 w-5 text-purple-500" />
              <CardTitle>Email Verification</CardTitle>
            </div>
            <CardDescription>Receive codes via email</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setupMFA({ method: "email" })} disabled={settings?.method === "email"} className="w-full">
              {settings?.method === "email" ? "Currently Active" : "Setup Email"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {settings && (
        <Card>
          <CardHeader><CardTitle>Current Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Method</span><span className="font-medium capitalize">{settings.method}</span></div>
            <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Status</span><Badge className={settings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>{settings.is_enabled ? "Enabled" : "Disabled"}</Badge></div>
            {settings.phone_number && <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Phone</span><span>{settings.phone_number}</span></div>}
            <div className="flex justify-between py-2"><span className="text-muted-foreground">Verified</span><span>{settings.verified_at ? "Yes" : "No"}</span></div>
            <div className="flex gap-2 mt-4">
              {!settings.is_enabled && <Button onClick={() => enableMFA(settings.id)} className="flex-1">Enable MFA</Button>}
              {settings.is_enabled && <Button variant="destructive" onClick={() => handleDisableMFA(settings.id)} className="flex-1">Disable MFA</Button>}
            </div>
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
    </div>
  );
}
