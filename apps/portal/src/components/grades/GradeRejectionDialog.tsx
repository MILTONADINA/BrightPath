/**
 * Grade Rejection Dialog
 * Handles grade rejection with reason and resubmission workflow
 * Matches specification: Grade rejection handling with reason field
 */

import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { rejectAssessmentWithNotification } from "@/lib/api/grades";
import { useQueryClient } from "@tanstack/react-query";
import { Box } from "@mui/material";

interface GradeRejectionDialogProps {
  open: boolean;
  onClose: () => void;
  assessmentId: string;
  onReject: () => void;
}

export function GradeRejectionDialog({
  open,
  onClose,
  assessmentId,
  onReject,
}: GradeRejectionDialogProps) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleReject = async () => {
    if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for rejecting these grades.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await rejectAssessmentWithNotification(assessmentId, reason);

      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      await queryClient.invalidateQueries({ queryKey: ["grades"] });

      toast({
        title: "Grades rejected",
        description: "The teacher has been notified and can resubmit with corrections.",
      });

      onReject();
      onClose();
      setReason("");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to reject grades:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reject grades",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject Grades</DialogTitle>
          <DialogDescription>
            Rejecting these grades will notify the teacher and allow them to resubmit with corrections.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Please provide a clear reason for rejection so the teacher can make the necessary corrections.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reason">
              Reason for Rejection <Box component="span" sx={{ color: 'error.main' }}>*</Box>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Incorrect grading scale used, missing student grades, calculation errors..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              required
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              This reason will be sent to the teacher along with the rejection notification.
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleReject(); /* handleReject catches its own errors */ }}
            disabled={!reason.trim() || isSubmitting}
            variant="destructive"
          >
            {isSubmitting ? "Rejecting..." : "Reject Grades"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

