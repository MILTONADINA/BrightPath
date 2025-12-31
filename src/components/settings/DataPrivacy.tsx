import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function DataPrivacy() {
  const { toast } = useToast();
  const [settings, setSettings] = useState({
    dataRetention: true,
    anonymizeData: false,
    shareAnalytics: true,
    thirdPartySharing: false,
    cookieConsent: true,
    activityTracking: true,
  });

  const handleExportData = () => {
    toast({
      title: "Export Started",
      description: "Your data export will be ready shortly",
    });
  };

  const handleDeleteData = () => {
    toast({
      title: "Data Deleted",
      description: "Selected data has been permanently removed",
      variant: "destructive",
    });
  };

  const handleSave = () => {
    toast({
      title: "Privacy settings updated",
      description: "Your data privacy preferences have been saved",
    });
  };

  return (
    <div className="space-y-6">
      {/* Privacy Alert */}
      <Alert>
        <SecurityIcon className="h-4 w-4" />
        <AlertDescription>
          We take your privacy seriously. All data is encrypted and stored securely in compliance
          with data protection regulations.
        </AlertDescription>
      </Alert>

      {/* Privacy Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <VisibilityIcon className="h-5 w-5" />
            Privacy Controls
          </CardTitle>
          <CardDescription>Manage how your data is used and shared</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="data-retention">Data Retention</Label>
              <p className="text-sm text-muted-foreground">
                Keep historical data for reporting and analysis
              </p>
            </div>
            <Switch
              id="data-retention"
              checked={settings.dataRetention}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, dataRetention: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="anonymize">Anonymize Data</Label>
              <p className="text-sm text-muted-foreground">
                Remove personally identifiable information from reports
              </p>
            </div>
            <Switch
              id="anonymize"
              checked={settings.anonymizeData}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, anonymizeData: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="analytics">Share Analytics</Label>
              <p className="text-sm text-muted-foreground">
                Help improve the platform with anonymous usage data
              </p>
            </div>
            <Switch
              id="analytics"
              checked={settings.shareAnalytics}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, shareAnalytics: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="third-party">Third-Party Sharing</Label>
              <p className="text-sm text-muted-foreground">
                Allow data sharing with integrated services
              </p>
            </div>
            <Switch
              id="third-party"
              checked={settings.thirdPartySharing}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, thirdPartySharing: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="cookies">Cookie Consent</Label>
              <p className="text-sm text-muted-foreground">
                Allow cookies for enhanced functionality
              </p>
            </div>
            <Switch
              id="cookies"
              checked={settings.cookieConsent}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, cookieConsent: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label htmlFor="tracking">Activity Tracking</Label>
              <p className="text-sm text-muted-foreground">
                Track user activity for security and audit purposes
              </p>
            </div>
            <Switch
              id="tracking"
              checked={settings.activityTracking}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, activityTracking: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StorageIcon className="h-5 w-5" />
            Data Management
          </CardTitle>
          <CardDescription>Export or delete your school's data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <Button variant="outline" onClick={handleExportData} className="flex-1">
              <DownloadIcon className="mr-2 h-4 w-4" />
              Export All Data
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="flex-1">
                  <DeleteIcon className="mr-2 h-4 w-4" />
                  Delete Data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <WarningIcon className="h-5 w-5 text-destructive" />
                    Are you absolutely sure?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete selected data
                    from our servers.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteData}>
                    Yes, delete data
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          <Alert variant="destructive">
            <WarningIcon className="h-4 w-4" />
            <AlertDescription>
              Deleting data is permanent and cannot be recovered. Please export your data before
              deletion.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Button onClick={handleSave} className="w-full" size="lg">
        Save Privacy Settings
      </Button>
    </div>
  );
}