/**
 * The grade-workflow action list, split out of GradeWorkflowActions.tsx so that
 * component stays under the portal 300-line gate.
 *
 * Every `canPerform` here is answered by the per-route role policy in
 * ./grade-workflow-permissions — never by a role LEVEL (INV-AUTHZ-001). Keeping
 * the list in one pure function also makes the client/server mirror directly
 * testable without rendering.
 */

import { SvgIconComponent } from "@mui/icons-material";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SendIcon from "@mui/icons-material/Send";
import type { GradeStatus } from "./GradeWorkflowStatusConfig";
import { canPerformGradeWorkflowAction } from "./grade-workflow-permissions";

export interface GradeWorkflowActionItem {
  status: GradeStatus;
  operation: "submit" | "hod_verify" | "exam_release" | "release" | "reject";
  label: string;
  description: string;
  variant: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  icon: SvgIconComponent;
  canPerform: boolean;
}

export interface GradeWorkflowActionInput {
  currentStatus: GradeStatus;
  departmentId?: string;
  /** The caller's role rows, exactly as `useRoleHierarchy().userRoles` gives them. */
  roles: ReadonlyArray<{ role?: string | null }> | null | undefined;
  /** Per-record check: is the caller the head of THIS department? */
  isHODOfDepartment: (departmentId: string) => boolean;
}

export function buildGradeWorkflowActions({
  currentStatus,
  departmentId,
  roles,
  isHODOfDepartment,
}: GradeWorkflowActionInput): GradeWorkflowActionItem[] {
  const may = (action: Parameters<typeof canPerformGradeWorkflowAction>[0]) =>
    canPerformGradeWorkflowAction(action, roles);
  const actions: GradeWorkflowActionItem[] = [];

  if (currentStatus === "draft") {
    actions.push({
      status: "submitted",
      operation: "submit",
      label: "Submit for Review",
      description: "Submit to HOD for verification",
      variant: "default",
      icon: SendIcon,
      // Was an unconditional `true`; PATCH .../status grants TEACHER, ADMIN, HOD.
      canPerform: may("submit"),
    });
  }

  if (currentStatus === "submitted" && departmentId) {
    actions.push({
      status: "verified",
      operation: "hod_verify",
      label: "HOD Verify",
      description: "Verify as Head of Department",
      variant: "default",
      icon: CheckCircleIcon,
      // POST .../verify-hod grants HOD, ADMIN, PRINCIPAL. The per-record check
      // stays so this department's own head keeps the button even where the
      // stored role row is department-scoped rather than a bare `hod`.
      canPerform: isHODOfDepartment(departmentId) || may("hod_verify"),
    });
    actions.push({
      status: "draft",
      operation: "reject",
      label: "Reject",
      description: "Reject and return to teacher",
      variant: "destructive",
      icon: CancelIcon,
      canPerform: isHODOfDepartment(departmentId) || may("reject"),
    });
  }

  if (currentStatus === "verified") {
    actions.push({
      status: "draft",
      operation: "reject",
      label: "Reject",
      description: "Reject and return to teacher",
      variant: "destructive",
      icon: CancelIcon,
      canPerform: may("reject"),
    });
    const mayRelease = may("release");
    actions.push({
      status: "released",
      operation: mayRelease ? "release" : "exam_release",
      label: mayRelease ? "Release Grades" : "Verify and Release Grades",
      description: "Make visible to students",
      variant: "default",
      icon: CheckCircleIcon,
      canPerform: mayRelease || may("exam_verify"),
    });
  }

  return actions;
}
