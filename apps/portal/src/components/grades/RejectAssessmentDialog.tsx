import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

interface RejectAssessmentDialogProps {
  open: boolean;
  assessmentId: string | null;
  rejectReason: string;
  onRejectReasonChange: (reason: string) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function RejectAssessmentDialog({
  open,
  assessmentId: _assessmentId,
  rejectReason,
  onRejectReasonChange,
  onOpenChange,
  onConfirm,
}: RejectAssessmentDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => onOpenChange(o)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reject Assessment</AlertDialogTitle>
          <AlertDialogDescription>
            Provide a reason for rejecting this assessment. It will be returned to the teacher for revision.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Textarea
          placeholder="Enter rejection reason..."
          value={rejectReason}
          onChange={(e) => onRejectReasonChange(e.target.value)}
          sx={{ minHeight: '100px' }}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={!rejectReason.trim()}>
            Reject
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
