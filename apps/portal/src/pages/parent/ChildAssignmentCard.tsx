/**
 * Child Assignment Card + status/due helpers
 * Extracted from ChildAssignments.tsx for file size compliance
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import WarningIcon from "@mui/icons-material/Warning";
import { format, isPast, differenceInDays } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";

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

interface Assignment {
  id: string;
  title: string;
  description?: string;
  due_date: string;
  total_points?: number;
  course?: { name?: string };
  class_section?: { name?: string };
  child_submission?: SubmissionInfo;
}

interface ChildAssignmentCardProps {
  assignment: Assignment;
}

export function ChildAssignmentCard({ assignment }: ChildAssignmentCardProps) {
  const statusInfo = getStatusInfo(assignment.child_submission, assignment.due_date);
  const dueInfo = getDueInfo(assignment.due_date);
  const StatusIcon = statusInfo.icon;

  return (
    <Card>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{assignment.title}</CardTitle>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 16, width: 16 }} />
              {assignment.course?.name} • {assignment.class_section?.name}
            </CardDescription>
          </Box>
          <Badge variant={statusInfo.variant} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <StatusIcon sx={{ height: 12, width: 12 }} />
            {statusInfo.label}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              <span className={dueInfo.urgent ? "text-destructive font-medium" : ""}>
                {dueInfo.text}
              </span>
            </Box>
            {assignment.total_points && (
              <Box sx={{ color: 'text.secondary' }}>{assignment.total_points} points</Box>
            )}
          </Box>
          {assignment.child_submission?.status === "graded" && (
            <Box sx={{ color: 'green.600', fontWeight: 500 }}>
              Score: {assignment.child_submission.score}/{assignment.total_points}
              {assignment.child_submission.grade && ` (${assignment.child_submission.grade})`}
            </Box>
          )}
        </Box>
        {assignment.description && (
          <Box component="p" className="line-clamp-2" sx={{ mt: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
            {assignment.description}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
