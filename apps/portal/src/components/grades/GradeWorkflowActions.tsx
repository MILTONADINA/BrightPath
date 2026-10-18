/**
 * Grade Workflow Actions Component
 * State machine controls for grade progression
 */

import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import { STATUS_CONFIG, type GradeStatus } from "./GradeWorkflowStatusConfig";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  updateAssessmentWorkflow,
  verifyAssessmentAsHOD,
  verifyAssessmentAsExamOfficer,
  releaseGrades,
} from "@/lib/api/grades";
import { useRoleHierarchy } from "@/hooks/useRoleHierarchy";
import { buildGradeWorkflowActions } from "./grade-workflow-action-list";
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

interface GradeWorkflowActionsProps {
  assessmentId: string;
  currentStatus: GradeStatus;
  courseId: string;
  departmentId?: string;
  onStatusChange?: () => void;
}


export function GradeWorkflowActions({
  assessmentId,
  currentStatus,
  departmentId,
  onStatusChange,
}: GradeWorkflowActionsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  // INV-AUTHZ-001: each transition follows its own backend route role policy;
  // a generic hierarchy answer cannot substitute for that capability question.
  // The per-route role policy lives in ./grade-workflow-permissions.
  const { isHODOfDepartment, userRoles } = useRoleHierarchy();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [rejectionDialogOpen, setRejectionDialogOpen] = useState(false);
  const [comments, setComments] = useState("");
  const [nextAction, setNextAction] = useState<{
    label: string;
    operation: "submit" | "hod_verify" | "exam_release" | "release";
  } | null>(null);

  const statusMutation = useMutation({
    mutationFn: async ({
      comments,
      operation,
    }: {
      comments: string;
      operation: "submit" | "hod_verify" | "exam_release" | "release";
    }) => {
      // R80: each transition has a dedicated, DTO-correct backend endpoint. The
      // generic PATCH /status only accepts { status } (@IsIn draft|published|
      // verified|released); the old payload (grade_status + timestamp/comment
      // fields) was rejected wholesale by forbidNonWhitelisted (every action 400'd).
      if (operation === "submit") {
        await updateAssessmentWorkflow(assessmentId, { status: "submitted" });
      } else if (operation === "hod_verify") {
        await verifyAssessmentAsHOD(assessmentId, true, comments);
      } else if (operation === "exam_release") {
        await verifyAssessmentAsExamOfficer(assessmentId, true, comments);
      } else if (operation === "release") {
        await releaseGrades(assessmentId);
      }
    },
    onSuccess: () => {
      toast({
        title: "Status Updated",
        description: `Assessment moved to ${nextAction?.label}`,
      });
      setDialogOpen(false);
      setComments("");
      onStatusChange?.();
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["assessments"] }),
        queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] }),
      ]);
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const openDialog = (
    label: string,
    operation: "submit" | "hod_verify" | "exam_release" | "release",
  ) => {
    setNextAction({ label, operation });
    setDialogOpen(true);
  };

  const handleConfirm = () => {
    if (!nextAction) return;
    statusMutation.mutate({
      comments,
      operation: nextAction.operation,
    });
  };

  const availableActions = buildGradeWorkflowActions({
    currentStatus,
    departmentId,
    roles: userRoles,
    isHODOfDepartment,
  });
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
            return (
              <Button
                key={action.status}
                onClick={() => {
                  if (action.operation === "reject") {
                    setRejectionDialogOpen(true);
                  } else {
                    openDialog(action.label, action.operation);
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
            <Box component="p">
              You don't have the required role to perform the next action in
              the workflow.
            </Box>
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
          void queryClient.invalidateQueries({ queryKey: ["assessments"] }); // invalidateQueries does not reject by default
          onStatusChange?.();
        }}
      />
    </Box>
  );
}
