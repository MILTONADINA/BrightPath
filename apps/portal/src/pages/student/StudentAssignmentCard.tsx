/**
 * Student Assignment Card + status/due helpers
 * Extracted from StudentAssignments.tsx for file size compliance
 */

import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { onActivate } from "@/lib/a11y/activate";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import UploadIcon from "@mui/icons-material/Upload";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { getStatusBadge, getDueDateDisplay } from "./StudentAssignmentCard.helpers";

interface Submission {
  status: string;
  score?: number | null;
  grade?: string | null;
}

interface Assignment {
  id: string;
  title: string;
  due_date: string | null;
  total_points?: number;
  allow_late_submission?: boolean | null;
  course_id?: string | null;
  course?: { id?: string; name?: string } | null;
  class_section?: { name?: string } | null;
  my_submission?: Submission | null;
}

interface StudentAssignmentCardProps {
  assignment: Assignment;
  onNavigate: (path: string) => void;
}

export function StudentAssignmentCard({ assignment, onNavigate }: StudentAssignmentCardProps) {
  return (
    <Card
      sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
      onClick={() => onNavigate(`/student/assignments/${assignment.id}`)} role="button" tabIndex={0} onKeyDown={onActivate(() => { onNavigate(`/student/assignments/${assignment.id}`) })}>
      <CardContent sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main', flexShrink: 0 }} />
              <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {assignment.title}
              </Box>
              {getStatusBadge(assignment)}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <MenuBookIcon sx={{ height: 12, width: 12 }} />
                {assignment.course?.name || "Unknown Course"}
              </Box>
              <span>{assignment.class_section?.name}</span>
              <span>{assignment.total_points} points</span>
            </Box>

            <Box sx={{ mt: 1 }}>{getDueDateDisplay(assignment.due_date)}</Box>

            {assignment.my_submission?.score !== null &&
              assignment.my_submission?.score !== undefined && (
                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Badge variant="outline" sx={{ bgcolor: 'success.light' }}>
                    Score: {assignment.my_submission.score}/{assignment.total_points}
                    {assignment.my_submission.grade && ` (${assignment.my_submission.grade})`}
                  </Badge>
                </Box>
              )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            {(!assignment.my_submission ||
              assignment.my_submission.status === "not_started" ||
              assignment.my_submission.status === "in_progress" ||
              assignment.my_submission.status === "returned") && (
              <Button size="sm">
                <UploadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                {assignment.my_submission?.status === "returned" ? "Resubmit" : "Submit"}
              </Button>
            )}
            {assignment.my_submission?.status === "submitted" ||
            assignment.my_submission?.status === "late" ? (
              <Button size="sm" variant="outline">View Submission</Button>
            ) : null}
            {(assignment.my_submission?.status === "graded" ||
              assignment.my_submission?.status === "returned") && (
              <Button size="sm" variant="outline">
                <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                View Feedback
              </Button>
            )}
            <ChevronRightIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
