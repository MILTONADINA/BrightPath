/**
 * Child Assignment Card + status/due helpers
 * Extracted from ChildAssignments.tsx for file size compliance
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";
import { getStatusInfo, getDueInfo } from "./ChildAssignmentCard.helpers";

type SubmissionInfo = {
  status: SubmissionStatus;
  score?: number | null;
  grade?: string | null;
} | null | undefined;

interface Assignment {
  id: string;
  title: string;
  description?: string;
  due_date: string | null;
  total_points?: number;
  course?: { name?: string } | null;
  class_section?: { name?: string } | null;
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
              <Box component="span" sx={dueInfo.urgent ? { color: 'error.main', fontWeight: 500 } : undefined}>
                {dueInfo.text}
              </Box>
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
          <Box component="p" sx={{ mt: 1.5, fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {assignment.description}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
