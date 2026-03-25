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

export function DataPrivacy() {
  const { toast } = useToast();
  const [settings, setSettings] = useState({
    dataRetention: true, anonymizeData: false, shareAnalytics: true,
    thirdPartySharing: false, cookieConsent: true, activityTracking: true,
  });

  const handleExportData = () => { toast({ title: "Export Started", description: "Your data export will be ready shortly" }); };
  const handleDeleteData = () => { toast({ title: "Data Deleted", description: "Selected data has been permanently removed", variant: "destructive" }); };
  const handleSave = () => { toast({ title: "Privacy settings updated", description: "Your data privacy preferences have been saved" }); };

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
            <Button variant="outline" onClick={handleExportData} sx={{ flex: 1 }}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />Export All Data
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" sx={{ flex: 1 }}><DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />Delete Data</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} />Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>This action cannot be undone. This will permanently delete selected data from our servers.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteData}>Yes, delete data</AlertDialogAction>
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

      <Button onClick={handleSave} sx={{ width: '100%' }} size="lg">Save Privacy Settings</Button>
    </Box>
  );
}
