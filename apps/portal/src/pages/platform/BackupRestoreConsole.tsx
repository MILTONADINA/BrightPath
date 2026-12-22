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
import { downloadJSON } from '@/lib/exports/portal-export';
import CircularProgress from "@mui/material/CircularProgress";
import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import {
  exportBackup,
  restoreBackup,
  RESTORE_CONFIRMATION,
  isBackupOperationDisabled,
  BACKUP_NOT_AVAILABLE_MESSAGE,
  type BackupExport,
} from "@/lib/api/backup";

import Box from "@mui/material/Box";
import { BackupRestoreDialog } from './BackupRestoreDialog';
import {
  BackupStatsGrid,
  BackupHistoryTable,
  type BackupRecord,
} from "./BackupRestoreConsole.parts";

function downloadJson(data: unknown, filename: string) {
  downloadJSON(data, filename);
}

export default function BackupRestoreConsole() {

  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupExport | null>(null);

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
    } catch (err) {
      // O-81-1: FIRST_SCHOOL_PORTAL_V1 admits no /backup operation.
      toast(isBackupOperationDisabled(err)
        ? { title: BACKUP_NOT_AVAILABLE_MESSAGE }
        : { title: "Backup failed", variant: "destructive" });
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
      setPendingRestore(parsed);
    } catch {
      toast({ title: "Restore failed", description: "Could not restore from the selected file.", variant: "destructive" });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleConfirmedRestore = async (confirmation: typeof RESTORE_CONFIRMATION) => {
    if (!pendingRestore || isRestoring || confirmation !== RESTORE_CONFIRMATION) return;
    const parsed = pendingRestore;
    setIsRestoring(true);
    try {
      await restoreBackup(parsed, confirmation);
      setPendingRestore(null);
      toast({
        title: "Restore complete",
        description: `Restored ${parsed.metadata.totalRecords} records from backup.`,
      });
    } catch (err) {
      toast(isBackupOperationDisabled(err)
        ? { title: BACKUP_NOT_AVAILABLE_MESSAGE }
        : {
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
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Backup &amp; Restore</Box>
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
              hidden
              onChange={(e) => { void handleRestoreFile(e); /* handleRestoreFile catches its own errors */ }}
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isRestoring || isCreatingBackup || pendingRestore !== null}>
              {isRestoring ? (
                <CircularProgress size={16} sx={{ mr: 1 }} />
              ) : (
                <RestoreIcon sx={{ height: 16, width: 16, mr: 1 }} />
              )}
              Restore from File
            </Button>
            <Button onClick={() => { void handleCreateBackup(); /* handleCreateBackup catches its own errors */ }} disabled={isCreatingBackup || isRestoring || pendingRestore !== null}>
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
        <BackupStatsGrid
          count={backups.length}
          totalSize={totalSize}
          lastBackup={lastBackup}
        />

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
        <BackupHistoryTable
          backups={backups}
          onExport={() => { void handleCreateBackup(); /* handleCreateBackup catches its own errors */ }}
          busy={isCreatingBackup || isRestoring || pendingRestore !== null}
        />
      </Box>
      <BackupRestoreDialog
        open={pendingRestore !== null}
        selectedBackup={null}
        busy={isRestoring}
        onOpenChange={(next) => { if (!next && !isRestoring) setPendingRestore(null); }}
        onRestore={(confirmation) => { void handleConfirmedRestore(confirmation); }}
      />
    </DashboardLayout>
  );
}
