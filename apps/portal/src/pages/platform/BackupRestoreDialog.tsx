import RestoreIcon from "@mui/icons-material/Restore";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format } from "date-fns";
import Box from "@mui/material/Box";

interface BackupRecord {
  id: string;
  created_at: string;
  size_mb: number;
  type: "automatic" | "manual";
  status: "completed" | "in_progress" | "failed";
  retention_days: number;
  storage_location: string;
}

interface BackupRestoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedBackup: BackupRecord | null;
  onRestore: () => void;
}

export function BackupRestoreDialog({ open, onOpenChange, selectedBackup, onRestore }: BackupRestoreDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restore from Backup</DialogTitle>
          <DialogDescription>
            Are you sure you want to restore from this backup? This will replace current data.
          </DialogDescription>
        </DialogHeader>
        {selectedBackup && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
            <p><strong>Backup Date:</strong> {format(new Date(selectedBackup.created_at), "PPpp")}</p>
            <p><strong>Size:</strong> {selectedBackup.size_mb} MB</p>
            <p><strong>Type:</strong> {selectedBackup.type}</p>
          </Box>
        )}
        <Alert>
          <AlertDescription sx={{ color: 'warning.dark' }}>
            This operation cannot be undone. A new backup will be created before restoring.
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onRestore}>
            <RestoreIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Restore
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
