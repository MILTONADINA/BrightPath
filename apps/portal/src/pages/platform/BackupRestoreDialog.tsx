import RestoreIcon from "@mui/icons-material/Restore";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { RESTORE_CONFIRMATION } from '@/lib/api/backup';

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
  onRestore: (confirmation: typeof RESTORE_CONFIRMATION) => void;
  busy?: boolean;
}

export function BackupRestoreDialog(props: BackupRestoreDialogProps) {
  // Unmount on close so no phrase survives a cancelled attempt.
  return props.open ? <RestoreConfirmation {...props} /> : null;
}

function RestoreConfirmation({ open, onOpenChange, selectedBackup, onRestore, busy = false }: BackupRestoreDialogProps) {
  const [confirmation, setConfirmation] = useState('');
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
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
            This operation cannot be undone. Verify that you have a recovery backup before restoring.
          </AlertDescription>
        </Alert>
        <TextField
          label="Confirmation phrase"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          helperText={`Type ${RESTORE_CONFIRMATION} to restore data.`}
          autoComplete="off"
          disabled={busy}
          fullWidth
        />
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={busy || confirmation !== RESTORE_CONFIRMATION} onClick={() => {
            if (!busy && confirmation === RESTORE_CONFIRMATION) onRestore(confirmation);
          }}>
            <RestoreIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Restore data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
