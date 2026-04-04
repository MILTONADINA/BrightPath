import ErrorIcon from "@mui/icons-material/Error";
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Box } from "@mui/material";

interface ErasureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  erasureReason: string;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  isProcessing: boolean;
}

export function ErasureDialog({
  open,
  onOpenChange,
  erasureReason,
  onReasonChange,
  onConfirm,
  onCancel,
  isProcessing,
}: ErasureDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Data Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to request deletion of your data?
            This action cannot be undone after the 30-day grace period.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="erasure-reason">Reason for deletion (optional)</Label>
            <Textarea
              id="erasure-reason"
              placeholder="Please provide a reason for your request..."
              value={erasureReason}
              onChange={(e) => onReasonChange(e.target.value)}
              rows={3}
            />
          </Box>

          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You will lose access to all your data including academic records,
              certificates, and account history after the 30-day grace period.
            </AlertDescription>
          </Alert>
        </Box>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? 'Processing...' : 'Confirm Deletion Request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
