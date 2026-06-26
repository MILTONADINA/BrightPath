import { useState } from "react";
import Box from "@mui/material/Box";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import SecurityIcon from "@mui/icons-material/Security";
import StorageIcon from "@mui/icons-material/Storage";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { exportTenantBackup, requestDataDeletion } from "@/lib/api/data-ops";
import { upsertSystemSetting } from "@/lib/api/settings";
import { getMyProfile } from "@/lib/api/profile";
import { prodConsole } from "@/lib/production-logger";

function errMsg(error: unknown): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (error instanceof Error ? error.message : "Unknown error")
  );
}

export function DataPrivacy() {
  const { toast } = useToast();
  const [settings, setSettings] = useState({
    dataRetention: true, anonymizeData: false, shareAnalytics: true,
    thirdPartySharing: false, cookieConsent: true, activityTracking: true,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Each handler awaits a REAL backend call and only shows a success toast on a
  // resolved 2xx. The destructive flow records a GDPR deletion request (it does
  // not perform an immediate hard-delete), so the message says "request
  // submitted" — never a fabricated "permanently removed".
  const handleExportData = async () => {
    setIsExporting(true);
    try {
      await exportTenantBackup();
      toast({ title: "Export Started", description: "Your data export has been generated" });
    } catch (error) {
      prodConsole.error("Data export failed:", error);
      toast({ title: "Export failed", description: errMsg(error), variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteData = async () => {
    setIsDeleting(true);
    try {
      await requestDataDeletion();
      toast({ title: "Deletion request submitted", description: "Your data deletion request has been recorded and will be processed." });
    } catch (error) {
      prodConsole.error("Data deletion request failed:", error);
      toast({ title: "Request failed", description: errMsg(error), variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // tenant_id is derived server-side from the JWT; the param is kept only for
      // the call-site signature and is never sent in the body.
      const profile = await getMyProfile();
      await upsertSystemSetting(profile.tenant_id ?? "", "data_privacy_preferences", settings);
      toast({ title: "Privacy settings updated", description: "Your data privacy preferences have been saved" });
    } catch (error) {
      prodConsole.error("Failed to save privacy settings:", error);
      toast({ title: "Save failed", description: errMsg(error), variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Alert>
        <SecurityIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          We take your privacy seriously. All data is encrypted and stored securely in compliance with data protection regulations.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><VisibilityIcon sx={{ height: 20, width: 20 }} />Privacy Controls</CardTitle>
          <CardDescription>Manage how your data is used and shared</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[
            { id: "data-retention", label: "Data Retention", desc: "Keep historical data for reporting and analysis", key: "dataRetention" },
            { id: "anonymize", label: "Anonymize Data", desc: "Remove personally identifiable information from reports", key: "anonymizeData" },
            { id: "analytics", label: "Share Analytics", desc: "Help improve the platform with anonymous usage data", key: "shareAnalytics" },
            { id: "third-party", label: "Third-Party Sharing", desc: "Allow data sharing with integrated services", key: "thirdPartySharing" },
            { id: "cookies", label: "Cookie Consent", desc: "Allow cookies for enhanced functionality", key: "cookieConsent" },
            { id: "tracking", label: "Activity Tracking", desc: "Track user activity for security and audit purposes", key: "activityTracking" },
          ].map((item) => (
            <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Label htmlFor={item.id}>{item.label}</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.desc}</Box>
              </Box>
              <Switch id={item.id} checked={settings[item.key as keyof typeof settings]}
                onCheckedChange={(checked) => setSettings({ ...settings, [item.key]: checked })} />
            </Box>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><StorageIcon sx={{ height: 20, width: 20 }} />Data Management</CardTitle>
          <CardDescription>Export or delete your school's data</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button variant="outline" onClick={handleExportData} disabled={isExporting} sx={{ flex: 1 }}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />{isExporting ? "Exporting..." : "Export All Data"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDeleting} sx={{ flex: 1 }}><DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />Delete Data</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} />Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>This submits a data deletion request. Once reviewed and processed, the selected data is permanently removed from our servers and cannot be recovered.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteData} disabled={isDeleting}>{isDeleting ? "Submitting..." : "Yes, request deletion"}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Box>
          <Alert variant="destructive">
            <WarningIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>Deleting data is permanent and cannot be recovered. Please export your data before deletion.</AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={isSaving} sx={{ width: '100%' }} size="lg">{isSaving ? "Saving..." : "Save Privacy Settings"}</Button>
    </Box>
  );
}
