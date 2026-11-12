/**
 * Helpers for StudentAssignmentCard.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { format, formatDistanceToNow, isPast, isFuture } from "date-fns";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

interface Submission {
  status: string;
  score?: number | null;
  grade?: string | null;
}

interface AssignmentLike {
  /** lms_assignments.due_date is nullable; `new Date(null)` is the epoch. */
  due_date: string | null;
  allow_late_submission?: boolean | null;
  my_submission?: Submission | null;
}

export function getStatusBadge(assignment: AssignmentLike | undefined) {
  if (!assignment) return null;

  const submission = assignment.my_submission;
  const isOverdue = isPast(new Date(assignment.due_date ?? 0));

  if (!submission || submission.status === "not_started") {
    if (isOverdue && !assignment.allow_late_submission) {
      return <Badge variant="destructive">Missed</Badge>;
    }
    if (isOverdue) return <Badge variant="destructive">Overdue</Badge>;
    return <Badge variant="outline">Not Started</Badge>;
  }

  switch (submission.status) {
    case "in_progress":
      return <Badge variant="secondary">In Progress</Badge>;
    case "submitted":
      return <Badge variant="default">Submitted</Badge>;
    case "late":
      return (
        <Badge variant="default" sx={{ bgcolor: 'warning.main', '&:hover': { bgcolor: 'warning.dark' } }}>
          Submitted Late
        </Badge>
      );
    case "graded":
      return (
        <Badge variant="default" sx={{ bgcolor: 'success.main', '&:hover': { bgcolor: 'success.dark' } }}>
          Graded
        </Badge>
      );
    case "returned":
      return <Badge variant="secondary">Returned for Revision</Badge>;
    default:
      return <Badge variant="outline">{submission.status}</Badge>;
  }
}

export function getDueDateDisplay(dueDate: string | null) {
  const date = new Date(dueDate ?? 0);
  const isOverdue = isPast(date);
  const isUpcoming = isFuture(date);

  if (isOverdue) {
    return (
      <Box component="span" sx={{ color: 'error.main', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <ErrorIcon sx={{ height: 12, width: 12 }} />
        Overdue by {formatDistanceToNow(date)}
      </Box>
    );
  }

  if (isUpcoming) {
    const hoursLeft = (date.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursLeft < 24) {
      return (
        <Box component="span" sx={{ color: 'warning.main', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <AccessTimeIcon sx={{ height: 12, width: 12 }} />
          Due in {formatDistanceToNow(date)}
        </Box>
      );
    }
  }

  return (
    <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
      Due {format(date, "MMM d, yyyy 'at' h:mm a")}
    </Box>
  );
}
