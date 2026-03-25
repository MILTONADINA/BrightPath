import { useState } from "react";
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
import { fetchTableBatchForExport } from "@/lib/api/data-ops";
import { upsertSystemSetting } from "@/lib/api/settings";
import { getMyProfile } from "@/lib/api/profile";
import { prodConsole } from "@/lib/production-logger";

export function BackupSettings() {
  const [isExporting, setIsExporting] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState("weekly");

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      type TableName = 'students' | 'staff' | 'enrollments' | 'grades' | 'invoices' | 'payments' | 'attendance_records' | 'timetable_entries';
      const tables: TableName[] = [
        "students", "staff", "enrollments", "grades", "invoices", "payments", "attendance_records", "timetable_entries",
      ];

      const exportData: Record<string, Record<string, unknown>[]> = {};

      for (const table of tables) {
        let allData: Record<string, unknown>[] = [];
        let from = 0;
        const batchSize = 1000;
        let hasMore = true;

        const { getTableColumns } = await import("@/lib/utils/query-helpers");
        const columns = getTableColumns(table);

        while (hasMore) {
          const data = await fetchTableBatchForExport(table, columns.split(','), from, from + batchSize - 1);
          if (!data || data.length === 0) {
            hasMore = false;
          } else {
            allData = allData.concat(data as Record<string, unknown>[]);
            from += batchSize;
            hasMore = data.length === batchSize;
          }
        }
        exportData[table] = allData;
      }

      const dataStr = JSON.stringify(exportData, null, 2);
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
            <Button onClick={handleExportData} disabled={isExporting} variant="outline">
              {isExporting ? (
                <><CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />Exporting...</>
              ) : (
                <><DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />Export Data</>
              )}
            </Button>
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
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Never</Box>
            </Box>
          </Box>

          <Button onClick={handleSaveBackupSettings}>Save Settings</Button>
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
