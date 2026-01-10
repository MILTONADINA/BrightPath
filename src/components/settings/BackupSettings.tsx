import { useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser } from "@/lib/services/authService";
import { toJson } from "@/types/supabase-helpers";

export function BackupSettings() {
  const [isExporting, setIsExporting] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState("weekly");

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      type TableName = 'students' | 'staff' | 'enrollments' | 'grades' | 'invoices' | 'payments' | 'attendance_records' | 'timetable_entries';
      const tables: TableName[] = [
        "students",
        "staff",
        "enrollments",
        "grades",
        "invoices",
        "payments",
        "attendance_records",
        "timetable_entries",
      ];

      const exportData: Record<string, Record<string, unknown>[]> = {};

      for (const table of tables) {
        // Fetch ALL rows without limit for complete backup - use batching to prevent memory issues
        // Note: For backups, we need all columns. Using SELECT_COLUMNS helper when available,
        // falling back to * for tables not yet in the mapping (should be added to db-columns.ts)
        let allData: Record<string, unknown>[] = [];
        let from = 0;
        const batchSize = 1000;
        let hasMore = true;

        // Get column list for this table (use helper if available, otherwise use * for complete backup)
        const { getTableColumns } = await import("@/lib/utils/query-helpers");
        const columns = getTableColumns(table);

        while (hasMore) {
        // Dynamic table access for complete backup
        const { data, error } = await supabase
            .from(table)
            .select(columns)
            .range(from, from + batchSize - 1);

          if (error) throw error;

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

      // Create downloadable file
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
      console.error("Error exporting data:", error);
      toast.error(`Export failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveBackupSettings = async () => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error('Profile not found');

      const { error } = await supabase
        .from("system_settings")
        .upsert({
          setting_key: "backup_frequency",
          setting_value: toJson({ frequency: backupFrequency }),
          tenant_id: profile.tenant_id,
        } satisfies Parameters<typeof supabase.from<'system_settings'>>[0] extends never
          ? Record<string, unknown>
          : { setting_key: string; setting_value: ReturnType<typeof toJson>; tenant_id: string });

      if (error) throw error;
      toast.success("Backup settings saved");
    } catch (error) {
      console.error("Error saving backup settings:", error);
      toast.error(`Failed to save: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Data Backup</CardTitle>
          <CardDescription>
            Export and backup your school data regularly
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <StorageIcon className="h-8 w-8 text-muted-foreground" />
            <div className="flex-1">
              <h4 className="font-semibold">Manual Backup</h4>
              <p className="text-sm text-muted-foreground">
                Export all school data to a JSON file
              </p>
            </div>
            <Button
              onClick={handleExportData}
              disabled={isExporting}
              variant="outline"
            >
              {isExporting ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  Export Data
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Automatic Backups</CardTitle>
          <CardDescription>
            Configure automatic backup schedule
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="backup-frequency">Backup Frequency</Label>
            <Select value={backupFrequency} onValueChange={setBackupFrequency}>
              <SelectTrigger id="backup-frequency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2 p-4 bg-muted rounded-lg">
            <AccessTimeIcon className="h-5 w-5 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm font-medium">Last Backup</p>
              <p className="text-xs text-muted-foreground">Never</p>
            </div>
          </div>

          <Button onClick={handleSaveBackupSettings}>Save Settings</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Restore Data</CardTitle>
          <CardDescription>
            Import data from a previous backup
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <UploadIcon className="h-8 w-8 text-muted-foreground" />
            <div className="flex-1">
              <h4 className="font-semibold">Import Backup</h4>
              <p className="text-sm text-muted-foreground">
                Restore data from a JSON backup file
              </p>
            </div>
            <Button variant="outline" disabled>
              <UploadIcon className="mr-2 h-4 w-4" />
              Import Data
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            ⚠️ Warning: Importing data will overwrite existing records
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
