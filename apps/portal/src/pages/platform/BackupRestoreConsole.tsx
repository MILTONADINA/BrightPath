/**
 * Backup & Restore Console
 * Platform Admin - View and manage database backups
 *
 * Wired to the real NestJS /backup endpoints (status/export/restore). Backup
 * history is persisted in the durable platform_settings store; there is no
 * fabricated fallback — an empty store renders an honest "No backups yet"
 * state. Create Backup performs a real export (downloads the JSON and records
 * a real history entry). Restore uploads a previously-exported backup file and
 * POSTs it to /backup/restore.
 */

import { useRef, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import DownloadIcon from "@mui/icons-material/Download";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow, format } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import {
  exportBackup,
  restoreBackup,
  type BackupExport,
} from "@/lib/api/backup";

import Box from "@mui/material/Box";

interface BackupRecord {
  id: string;
  created_at: string;
  size_mb: number;
  type: "manual";
  status: "completed";
  retention_days: number;
  storage_location: string;
  total_records: number;
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BackupRestoreConsole() {

  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // Backup history is persisted in the durable platform_settings store.
  const { data: savedBackups, isLoading, error } = usePlatformSettingsValue<BackupRecord[]>("backup_history");
  const saveMutation = useSavePlatformSettingsValue();

  // No fabricated fallback — empty store means no backups have been taken yet.
  const backups = savedBackups ?? [];

  const handleCreateBackup = async () => {
    setIsCreatingBackup(true);
    try {
      // Real export against the live tenant data.
      const exported = await exportBackup();
      downloadJson(exported, `brightpath-backup-${exported.exportedAt}.json`);

      const sizeMb = Math.max(
        1,
        Math.round((JSON.stringify(exported).length / (1024 * 1024)) * 10) / 10,
      );
      const newBackup: BackupRecord = {
        id: `backup-${Date.now()}`,
        created_at: exported.exportedAt,
        size_mb: sizeMb,
        type: "manual",
        status: "completed",
        retention_days: 30,
        storage_location: "downloaded",
        total_records: exported.metadata.totalRecords,
      };
      saveMutation.mutate(
        { key: "backup_history", value: [newBackup, ...backups] },
        { onSuccess: () => toast({ title: "Backup exported and downloaded" }) },
      );
    } catch {
      toast({ title: "Backup failed", variant: "destructive" });
    } finally {
      setIsCreatingBackup(false);
    }
  };

  // Restore from a previously-exported backup file (real round-trip).
  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupExport;
      if (!parsed?.tables || !parsed?.metadata) {
        throw new Error("Invalid backup file");
      }
      await restoreBackup(parsed);
      toast({
        title: "Restore complete",
        description: `Restored ${parsed.metadata.totalRecords} records from backup.`,
      });
    } catch {
      toast({
        title: "Restore failed",
        description: "Could not restore from the selected file.",
        variant: "destructive",
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const totalSize = backups.reduce((sum, b) => sum + b.size_mb, 0);
  const lastBackup = backups[0];

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Backup & Restore</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage database backups and recovery points
            </Box>
          </div>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Select backup file to restore"
              accept="application/json,.json"
              style={{ display: "none" }}
              onChange={handleRestoreFile}
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isRestoring || isCreatingBackup}>
              {isRestoring ? (
                <CircularProgress size={16} sx={{ mr: 1 }} />
              ) : (
                <RestoreIcon sx={{ height: 16, width: 16, mr: 1 }} />
              )}
              Restore from File
            </Button>
            <Button onClick={handleCreateBackup} disabled={isCreatingBackup || isRestoring}>
              {isCreatingBackup ? (
                <CircularProgress size={16} sx={{ mr: 1 }} />
              ) : (
                <BackupIcon sx={{ height: 16, width: 16, mr: 1 }} />
              )}
              Create Backup
            </Button>
          </Box>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Backups</CardTitle>
              <BackupIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{backups.length}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Size</CardTitle>
              <CloudDoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(totalSize / 1024).toFixed(1)} GB</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Last Backup</CardTitle>
              <ScheduleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {lastBackup ? formatDistanceToNow(new Date(lastBackup.created_at), { addSuffix: true }) : "Never"}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: lastBackup ? 'success.main' : 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: lastBackup ? 'green.600' : 'text.secondary' }}>
                {lastBackup ? "Healthy" : "No backups"}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Schedule Info */}
        <Alert>
          <ScheduleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <strong>Point-in-time recovery:</strong> Supabase maintains automatic
            point-in-time recovery for the managed database. Use Create Backup to
            export a portable JSON snapshot of this tenant's data on demand.
          </AlertDescription>
        </Alert>

        {/* Backup History */}
        <Card>
          <CardHeader>
            <CardTitle>Backup History</CardTitle>
            <CardDescription>Manual exports taken from this console</CardDescription>
          </CardHeader>
          <CardContent>
            {backups.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                <BackupIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.3 }} />
                <Box component="p">No backups yet</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Create a backup to export this tenant's data.</Box>
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {backups.map((backup) => (
                    <TableRow key={backup.id}>
                      <TableCell>
                        <div>
                          <Box sx={{ fontWeight: 500 }}>
                            {format(new Date(backup.created_at), "MMM d, yyyy")}
                          </Box>
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {format(new Date(backup.created_at), "h:mm a")}
                          </Box>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="default">{backup.type}</Badge>
                      </TableCell>
                      <TableCell>{backup.total_records.toLocaleString()}</TableCell>
                      <TableCell>{backup.size_mb} MB</TableCell>
                      <TableCell>
                        <Badge variant="default">{backup.status}</Badge>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Tooltip title="Export a fresh snapshot">
                          <span>
                            <IconButton
                              aria-label="Export snapshot"
                              size="small"
                              onClick={handleCreateBackup}
                              disabled={isCreatingBackup || isRestoring}
                            >
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
