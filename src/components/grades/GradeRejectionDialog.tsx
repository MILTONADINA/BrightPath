/**
 * Grade Rejection Dialog
 * Handles grade rejection with reason and resubmission workflow
 * Matches specification: Grade rejection handling with reason field
 */

import { useState } from "react";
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
import { AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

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
      // Update assessment status to rejected
      const { error: updateError } = await supabase
        .from("assessments")
        .update({
          workflow_status: "rejected",
          metadata: {
            rejection_reason: reason,
            rejected_at: new Date().toISOString(),
          },
        })
        .eq("id", assessmentId);

      if (updateError) throw updateError;

      // Create notification for teacher
      const { data: assessment } = await supabase
        .from("assessments")
        .select("created_by, tenant_id")
        .eq("id", assessmentId)
        .single();

      if (assessment?.created_by) {
        await supabase.from("notifications").insert({
          tenant_id: assessment.tenant_id,
          recipient_id: assessment.created_by,
          channel: "email",
          subject: "Grades Rejected",
          body: `Your grades for assessment have been rejected. Reason: ${reason}`,
          status: "pending",
        });
      }

      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["grades"] });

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
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Please provide a clear reason for rejection so the teacher can make the necessary corrections.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="reason">
              Reason for Rejection <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="reason"
              placeholder="e.g., Incorrect grading scale used, missing student grades, calculation errors..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              required
            />
            <p className="text-xs text-muted-foreground">
              This reason will be sent to the teacher along with the rejection notification.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleReject}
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

