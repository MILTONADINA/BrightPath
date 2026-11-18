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
            Your school will review this request. Nothing is deleted until they
            approve it.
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
              You will lose access to your account if your school approves, and
              your personal details are removed. Attendance, grades and payment
              records are kept, because the school must keep them.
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
