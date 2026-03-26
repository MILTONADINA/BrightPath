/**
 * Grade Workflow Actions Component
 * State machine controls for grade progression
 */

import { useState } from "react";
import { SvgIconComponent } from "@mui/icons-material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import SendIcon from "@mui/icons-material/Send";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateAssessmentWorkflow } from "@/lib/api/grades";
import { useRoleHierarchy } from "@/hooks/useRoleHierarchy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import { Badge } from "@/components/ui/badge";
import { GradeRejectionDialog } from "./GradeRejectionDialog";
import { Box } from "@mui/material";

type GradeStatus =
  | "draft"
  | "submitted"
  | "hod_verified"
  | "exam_verified"
  | "released";

interface GradeWorkflowActionsProps {
  assessmentId: string;
  currentStatus: GradeStatus;
  courseId: string;
  departmentId?: string;
  onStatusChange?: () => void;
}


const STATUS_CONFIG: Record<
  GradeStatus,
  {
    label: string;
    color: string;
    icon: SvgIconComponent;
    description: string;
  }
> = {
  draft: {
    label: "Draft",
    color: "grey.500",
    icon: AccessTimeIcon,
    description: "Grades being entered",
  },
  submitted: {
    label: "Submitted",
    color: "primary.main",
    icon: SendIcon,
    description: "Awaiting HOD verification",
  },
  hod_verified: {
    label: "HOD Verified",
    color: "secondary.main",
    icon: CheckCircleIcon,
    description: "Awaiting Exam Officer verification",
  },
  exam_verified: {
    label: "Exam Verified",
    color: "warning.main",
    icon: VerifiedUserIcon,
    description: "Awaiting Principal release",
  },
  released: {
    label: "Released",
    color: "success.main",
    icon: CheckCircleIcon,
    description: "Visible to students",
  },
};

export function GradeWorkflowActions({
  assessmentId,
  currentStatus,
  departmentId,
  onStatusChange,
}: GradeWorkflowActionsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isHODOfDepartment, hasRole, canVerifyGrades, canReleaseGrades } =
    useRoleHierarchy();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [rejectionDialogOpen, setRejectionDialogOpen] = useState(false);
  const [comments, setComments] = useState("");
  const [nextAction, setNextAction] = useState<{
    status: GradeStatus;
    label: string;
  } | null>(null);

  const statusMutation = useMutation({
    mutationFn: async ({
      newStatus,
      comments,
    }: {
      newStatus: GradeStatus;
      comments: string;
    }) => {
      const updateData: {
        grade_status: GradeStatus;
        submitted_at?: string;
        hod_verified_at?: string;
        hod_comments?: string;
        exam_verified_at?: string;
        exam_comments?: string;
        released_at?: string;
        release_comments?: string;
      } = { grade_status: newStatus };

      // Set appropriate timestamp and comment fields
      if (newStatus === "submitted") {
        updateData.submitted_at = new Date().toISOString();
      } else if (newStatus === "hod_verified") {
        updateData.hod_verified_at = new Date().toISOString();
        updateData.hod_comments = comments;
      } else if (newStatus === "exam_verified") {
        updateData.exam_verified_at = new Date().toISOString();
        updateData.exam_comments = comments;
      } else if (newStatus === "released") {
        updateData.released_at = new Date().toISOString();
        updateData.release_comments = comments;
      }

      await updateAssessmentWorkflow(assessmentId, updateData);
    },
    onSuccess: () => {
      toast({
        title: "Status Updated",
        description: `Assessment moved to ${nextAction?.label}`,
      });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] });
      setDialogOpen(false);
      setComments("");
      onStatusChange?.();
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const openDialog = (status: GradeStatus, label: string) => {
    setNextAction({ status, label });
    setDialogOpen(true);
  };

  const handleConfirm = () => {
    if (!nextAction) return;
    statusMutation.mutate({
      newStatus: nextAction.status,
      comments,
    });
  };

  // Determine available actions based on current status and user role
  const getAvailableActions = () => {
    const actions: Array<{
      status: GradeStatus;
      label: string;
      description: string;
      variant: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
      icon: SvgIconComponent;
      canPerform: boolean;
    }> = [];

    if (currentStatus === "draft") {
      actions.push({
        status: "submitted",
        label: "Submit for Review",
        description: "Submit to HOD for verification",
        variant: "default",
        icon: SendIcon,
        canPerform: true,
      });
    }

    if (currentStatus === "submitted" && departmentId) {
      actions.push({
        status: "hod_verified",
        label: "HOD Verify",
        description: "Verify as Head of Department",
        variant: "default",
        icon: CheckCircleIcon,
        canPerform: isHODOfDepartment(departmentId),
      });
      actions.push({
        status: "draft",
        label: "Reject",
        description: "Reject and return to teacher",
        variant: "destructive",
        icon: CancelIcon,
        canPerform: isHODOfDepartment(departmentId),
      });
    }

    if (currentStatus === "hod_verified") {
      actions.push({
        status: "exam_verified",
        label: "Exam Verify",
        description: "Verify as Exam Officer",
        variant: "default",
        icon: VerifiedUserIcon,
        canPerform: hasRole("exam_officer") || canVerifyGrades(),
      });
      actions.push({
        status: "draft",
        label: "Reject",
        description: "Reject and return to teacher",
        variant: "destructive",
        icon: CancelIcon,
        canPerform: hasRole("exam_officer") || canVerifyGrades(),
      });
    }

    if (currentStatus === "exam_verified") {
      actions.push({
        status: "released",
        label: "Release Grades",
        description: "Make visible to students",
        variant: "default",
        icon: CheckCircleIcon,
        canPerform: hasRole("principal") || canReleaseGrades(),
      });
    }

    return actions;
  };

  const availableActions = getAvailableActions();
  const config = STATUS_CONFIG[currentStatus];
  const IconComponent = config.icon;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Badge sx={{ bgcolor: config.color, color: 'primary.contrastText' }}>
          <IconComponent sx={{ height: 12, width: 12, mr: 0.5 }} />
          {config.label}
        </Badge>
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          {config.description}
        </Box>
      </Box>

      {availableActions.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {availableActions.map((action) => {
            const ActionIconComponent = action.icon;
            const isReject = action.label === "Reject";
            return (
              <Button
                key={action.status}
                onClick={() => {
                  if (isReject) {
                    setRejectionDialogOpen(true);
                  } else {
                    openDialog(action.status, action.label);
                  }
                }}
                disabled={!action.canPerform || statusMutation.isPending}
                variant={action.variant}
                size="sm"
              >
                <ActionIconComponent sx={{ height: 16, width: 16, mr: 1 }} />
                {action.label}
              </Button>
            );
          })}
        </Box>
      )}

      {availableActions.some((a) => !a.canPerform) && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 1.5, bgcolor: 'grey.100', borderRadius: 1 }}>
          <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary', mt: 0.25 }} />
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            <Box component="p" sx={{ fontWeight: 500 }}>Permissions Required</Box>
            <p>
              You don't have the required role to perform the next action in
              the workflow.
            </p>
          </Box>
        </Box>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{nextAction?.label}</DialogTitle>
            <DialogDescription>
              Add comments about this verification (optional)
            </DialogDescription>
          </DialogHeader>

          <Textarea
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter any comments or notes..."
            rows={4}
          />

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={statusMutation.isPending}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirm} disabled={statusMutation.isPending}>
              {statusMutation.isPending ? "Processing..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GradeRejectionDialog
        open={rejectionDialogOpen}
        onClose={() => setRejectionDialogOpen(false)}
        assessmentId={assessmentId}
        onReject={() => {
          queryClient.invalidateQueries({ queryKey: ["assessments"] });
          onStatusChange?.();
        }}
      />
    </Box>
  );
}
