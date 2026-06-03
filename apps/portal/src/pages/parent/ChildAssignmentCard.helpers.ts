/**
 * Helpers for ChildAssignmentCard.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import WarningIcon from "@mui/icons-material/Warning";
import { format, isPast, differenceInDays } from "date-fns";
import type { SubmissionStatus } from "@/types/database";

type SubmissionInfo = {
  status: SubmissionStatus;
  score?: number | null;
  grade?: string | null;
} | null | undefined;

export function getStatusInfo(submission: SubmissionInfo, dueDate: string) {
  const isOverdue = isPast(new Date(dueDate));

  if (!submission || submission.status === "not_started") {
    if (isOverdue) {
      return { label: "Overdue", variant: "destructive" as const, icon: WarningIcon };
    }
    return { label: "Not Started", variant: "outline" as const, icon: AccessTimeIcon };
  }

  switch (submission.status) {
    case "in_progress":
      if (isOverdue) {
        return { label: "Overdue (Draft)", variant: "destructive" as const, icon: WarningIcon };
      }
      return { label: "In Progress", variant: "secondary" as const, icon: AccessTimeIcon };
    case "submitted":
      return { label: "Submitted", variant: "default" as const, icon: CheckCircleIcon };
    case "late":
      return { label: "Submitted Late", variant: "secondary" as const, icon: AccessTimeIcon };
    case "graded":
      return {
        label: `Graded: ${submission.score}${submission.grade ? ` (${submission.grade})` : ""}`,
        variant: "default" as const,
        icon: CheckCircleIcon,
      };
    case "returned":
      return { label: "Needs Revision", variant: "secondary" as const, icon: WarningIcon };
    default:
      return { label: "Unknown", variant: "outline" as const, icon: DescriptionIcon };
  }
}

export function getDueInfo(dueDate: string) {
  const due = new Date(dueDate);
  const now = new Date();
  const diff = differenceInDays(due, now);

  if (isPast(due)) {
    return { text: `Overdue by ${Math.abs(diff)} days`, urgent: true };
  }
  if (diff === 0) return { text: "Due today", urgent: true };
  if (diff === 1) return { text: "Due tomorrow", urgent: true };
  if (diff <= 3) return { text: `Due in ${diff} days`, urgent: true };
  return { text: format(due, "MMM d, yyyy"), urgent: false };
}
