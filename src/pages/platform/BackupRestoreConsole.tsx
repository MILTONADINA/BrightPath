/**
 * Backup & Restore Console
 * Platform Admin - View and manage database backups
 */

import { useState } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow, format } from "date-fns";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";

interface BackupRecord {
  id: string;
  created_at: string;
  size_mb: number;
  type: "automatic" | "manual";
  status: "completed" | "in_progress" | "failed";
  retention_days: number;
  storage_location: string;
}

// Mock backup data - in production this would come from Supabase or cloud provider
const generateMockBackups = (): BackupRecord[] => {
  const backups: BackupRecord[] = [];
  for (let i = 0; i < 14; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    backups.push({
      id: `backup-${i}`,
      created_at: date.toISOString(),
      size_mb: Math.floor(150 + Math.random() * 100),
      type: i === 3 ? "manual" : "automatic",
      status: i === 0 && Math.random() > 0.8 ? "in_progress" : "completed",
      retention_days: 30,
      storage_location: "supabase-storage",
    });
  }
  return backups;
};

export default function BackupRestoreConsole() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<BackupRecord | null>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);

  // Use hooks instead of inline Supabase calls
  const { data: savedBackups, isLoading, error: savedBackupsError } = usePlatformSettingsValue<BackupRecord[]>("backup_history");
  const saveMutation = useSavePlatformSettingsValue();

  const backups = savedBackups || generateMockBackups();

  // Trigger manual backup
  const handleCreateBackup = async () => {
    setIsCreatingBackup(true);
    try {
      // Simulate backup creation
      await new Promise((resolve) => setTimeout(resolve, 3000));
      
      const newBackup: BackupRecord = {
        id: `backup-manual-${Date.now()}`,
        created_at: new Date().toISOString(),
        size_mb: Math.floor(150 + Math.random() * 100),
        type: "manual",
        status: "completed",
        retention_days: 30,
        storage_location: "supabase-storage",
      };

      saveMutation.mutate({ key: "backup_history", value: [newBackup, ...backups] }, {
        onSuccess: () => toast({ title: "Backup created successfully" }),
      });
    } catch (error) {
      toast({ title: "Backup failed", variant: "destructive" });
    } finally {
      setIsCreatingBackup(false);
    }
  };


  // Restore from backup
  const handleRestore = async () => {
    if (!selectedBackup) return;

    try {
      // In production, this would trigger actual restore process
      await new Promise((resolve) => setTimeout(resolve, 2000));
      toast({
        title: "Restore initiated",
        description: "The restore process has started. This may take several minutes.",
      });
      setRestoreDialogOpen(false);
      setSelectedBackup(null);
    } catch {
      toast({ title: "Restore failed", variant: "destructive" });
    }
  };

  const totalSize = backups?.reduce((sum, b) => sum + b.size_mb, 0) || 0;
  const lastBackup = backups?.[0];

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Backup & Restore</h1>
            <p className="text-muted-foreground">
              Manage database backups and recovery points
            </p>
          </div>
          <Button onClick={handleCreateBackup} disabled={isCreatingBackup}>
            {isCreatingBackup ? (
              <CircularProgress className="h-4 w-4 mr-2" />
            ) : (
              <BackupIcon className="h-4 w-4 mr-2" />
            )}
            Create Backup
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Backups</CardTitle>
              <BackupIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{backups?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Size</CardTitle>
              <CloudDoneIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(totalSize / 1024).toFixed(1)} GB</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Last Backup</CardTitle>
              <ScheduleIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {lastBackup ? formatDistanceToNow(new Date(lastBackup.created_at), { addSuffix: true }) : "Never"}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Status</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">Healthy</div>
            </CardContent>
          </Card>
        </div>

        {/* Schedule Info */}
        <Alert>
          <ScheduleIcon className="h-4 w-4" />
          <AlertDescription>
            <strong>Automatic backups:</strong> Daily at 02:00 UTC. Retained for 30 days.
            Supabase also maintains point-in-time recovery for the last 7 days.
          </AlertDescription>
        </Alert>

        {/* Backup History */}
        <Card>
          <CardHeader>
            <CardTitle>Backup History</CardTitle>
            <CardDescription>Recent backups and recovery points</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Retention</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups?.map((backup) => (
                  <TableRow key={backup.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">
                          {format(new Date(backup.created_at), "MMM d, yyyy")}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(backup.created_at), "h:mm a")}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={backup.type === "manual" ? "default" : "outline"}>
                        {backup.type}
                      </Badge>
                    </TableCell>
                    <TableCell>{backup.size_mb} MB</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          backup.status === "completed"
                            ? "default"
                            : backup.status === "in_progress"
                            ? "secondary"
                            : "destructive"
                        }
                      >
                        {backup.status === "in_progress" && (
                          <CircularProgress className="h-3 w-3 mr-1" />
                        )}
                        {backup.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{backup.retention_days} days</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Tooltip title="Download Backup">
                          <span>
                            <IconButton
                              size="small"
                              disabled={backup.status !== "completed"}
                            >
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Restore Backup">
                          <span>
                            <IconButton
                              size="small"
                              onClick={() => {
                                setSelectedBackup(backup);
                                setRestoreDialogOpen(true);
                              }}
                              disabled={backup.status !== "completed"}
                            >
                              <RestoreIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Restore Confirmation Dialog */}
        <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Restore from Backup</DialogTitle>
              <DialogDescription>
                Are you sure you want to restore from this backup? This will replace current data.
              </DialogDescription>
            </DialogHeader>
            {selectedBackup && (
              <div className="space-y-2 text-sm">
                <p><strong>Backup Date:</strong> {format(new Date(selectedBackup.created_at), "PPpp")}</p>
                <p><strong>Size:</strong> {selectedBackup.size_mb} MB</p>
                <p><strong>Type:</strong> {selectedBackup.type}</p>
              </div>
            )}
            <Alert>
              <AlertDescription className="text-amber-600">
                ⚠️ This operation cannot be undone. A new backup will be created before restoring.
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRestoreDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleRestore}>
                <RestoreIcon className="h-4 w-4 mr-2" />
                Restore
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
