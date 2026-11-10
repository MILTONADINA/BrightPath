import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import StorageIcon from "@mui/icons-material/Storage";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { exportTenantBackup } from "@/lib/api/data-ops";
import { fetchSystemSetting, upsertSystemSetting } from "@/lib/api/settings";
import { fetchBackupStatus } from "@/lib/api/backup";
import { getMyProfile } from "@/lib/api/profile";
import { prodConsole } from "@/lib/production-logger";

export function BackupSettings() {
  const [isExporting, setIsExporting] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState("weekly");

  // "Last Backup" was the literal string "Never" — on a card whose own export
  // button writes a backup, and beside a status endpoint that has always
  // returned the real timestamp. The sibling platform console reads it
  // correctly (BackupRestoreConsole.parts).
  const { data: backupStatus } = useQuery({
    queryKey: ["backup-status"],
    queryFn: fetchBackupStatus,
  });

  // …and the frequency select reopened on a hardcoded "weekly" whatever the
  // tenant had saved, because only the WRITE half of the setting existed.
  const { data: savedFrequency } = useQuery({
    queryKey: ["system-setting", "backup_frequency"],
    queryFn: () => fetchSystemSetting<{ frequency?: string }>("backup_frequency"),
  });
  useEffect(() => {
    const stored = savedFrequency?.frequency;
    if (typeof stored === "string" && stored) setBackupFrequency(stored);
  }, [savedFrequency]);

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      // Single tenant-scoped export via the real POST /backup/export route.
      const backup = await exportTenantBackup();

      const dataStr = JSON.stringify(backup, null, 2);
      const dataBlob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `school_backup_${new Date().toISOString().split("T")[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Data exported successfully");
    } catch (error) {
      prodConsole.error("Error exporting data:", error);
      toast.error(`Export failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveBackupSettings = async () => {
    try {
      const myProfile = await getMyProfile();
      if (!myProfile?.tenant_id) throw new Error('Profile not found');
      await upsertSystemSetting(myProfile.tenant_id, "backup_frequency", { frequency: backupFrequency } as Record<string, unknown>);
      toast.success("Backup settings saved");
    } catch (error) {
      prodConsole.error("Error saving backup settings:", error);
      toast.error(`Failed to save: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Data Backup</CardTitle>
          <CardDescription>Export and backup your school data regularly</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <StorageIcon sx={{ height: 32, width: 32, color: 'text.secondary' }} />
            <Box sx={{ flex: 1 }}>
              <Box component="h4" sx={{ fontWeight: 600 }}>Manual Backup</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Export all school data to a JSON file</Box>
            </Box>
            {CLIENT_ROW_EXPORT_ADMITTED && (
              <Button onClick={() => { void handleExportData(); }} disabled={isExporting} variant="outline">
                {isExporting ? (
                  <><CircularProgress size={16} sx={{ mr: 1 }} />Exporting...</>
                ) : (
                  <><DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />Export Data</>
                )}
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Automatic Backups</CardTitle>
          <CardDescription>Configure automatic backup schedule</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="backup-frequency">Backup Frequency</Label>
            <Select value={backupFrequency} onValueChange={setBackupFrequency}>
              <SelectTrigger id="backup-frequency"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
            <AccessTimeIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
            <Box sx={{ flex: 1 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Last Backup</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {backupStatus?.lastBackupAt
                  ? formatDistanceToNow(new Date(backupStatus.lastBackupAt), { addSuffix: true })
                  : "Never"}
              </Box>
            </Box>
          </Box>

          <Button onClick={() => { void handleSaveBackupSettings(); }}>Save Settings</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Restore Data</CardTitle>
          <CardDescription>Import data from a previous backup</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <UploadIcon sx={{ height: 32, width: 32, color: 'text.secondary' }} />
            <Box sx={{ flex: 1 }}>
              <Box component="h4" sx={{ fontWeight: 600 }}>Import Backup</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Restore data from a JSON backup file</Box>
            </Box>
            <Button variant="outline" disabled>
              <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />Import Data
            </Button>
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 2 }}>
            Warning: Importing data will overwrite existing records
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
