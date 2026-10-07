import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import { format, formatDistanceToNow } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Box from "@mui/material/Box";
import type {
  StudentAssignmentFile,
  StudentAssignmentView,
  StudentSubmissionView,
} from "./types";

interface StudentAssignmentInfoProps {
  assignment: StudentAssignmentView;
  submission: StudentSubmissionView | null;
  isOverdue: boolean;
}

export function StudentAssignmentInfo({
  assignment,
  submission,
  isOverdue,
}: StudentAssignmentInfoProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <CardTitle sx={{ fontSize: '1.25rem' }}>{assignment.title}</CardTitle>
            <CardDescription sx={{ mt: 0.5 }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 16, width: 16 }} />
                {assignment.course?.name} •{" "}
                {assignment.class_section?.name}
              </Box>
            </CardDescription>
          </div>
          <Badge
            variant={
              submission?.status === "graded" ||
              submission?.status === "returned"
                ? "default"
                : submission?.status === "submitted" ||
                  submission?.status === "late"
                ? "secondary"
                : isOverdue
                ? "destructive"
                : "outline"
            }
          >
            {submission?.status === "returned"
              ? "Returned for Revision"
              : submission?.status || "Not Started"}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {assignment.description && (
          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Description</Box>
            <Box component="p" sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
              {assignment.description}
            </Box>
          </div>
        )}

        {assignment.instructions && (
          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Instructions</Box>
            <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: '8px', whiteSpace: 'pre-wrap' }}>
              {assignment.instructions}
            </Box>
          </div>
        )}

        {/* Attached Files (from teacher) */}
        {assignment.files && assignment.files.length > 0 && (
          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Attached Resources</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {assignment.files.map((file: StudentAssignmentFile) => (
                <Box
                  key={file.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.name}</Box>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      ({(file.size / 1024).toFixed(1)} KB)
                    </Box>
                  </Box>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Download ${file.name}`}
                    disabled={!file.url}
                    onClick={() => {
                      if (file.url) window.open(file.url, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
              ))}
            </Box>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface StudentAssignmentSidebarProps {
  assignment: StudentAssignmentView;
  isOverdue: boolean;
}

export function StudentAssignmentSidebar({
  assignment,
  isOverdue,
}: StudentAssignmentSidebarProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Due Date Card */}
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
            Due Date
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
            {format(new Date(assignment.due_date), "MMM d, yyyy")}
          </Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {format(new Date(assignment.due_date), "h:mm a")}
          </Box>
          {isOverdue ? (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main', mt: 1 }}>
              Overdue by{" "}
              {formatDistanceToNow(new Date(assignment.due_date))}
            </Box>
          ) : (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
              {formatDistanceToNow(new Date(assignment.due_date))} remaining
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Points Card */}
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
            <EmojiEventsIcon sx={{ height: 16, width: 16 }} />
            Points
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assignment.total_points}</Box>
          {assignment.passing_points && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Passing: {assignment.passing_points} points
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Assignment Info */}
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Details</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Type</Box>
            <Box component="span" sx={{ textTransform: 'capitalize' }}>{assignment.assignment_type}</Box>
          </Box>
          <Separator />
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Late Submissions</Box>
            <span>
              {assignment.allow_late_submission ? "Allowed" : "Not Allowed"}
            </span>
          </Box>
          {assignment.allow_late_submission && (
            <>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Late Penalty</Box>
                <span>{assignment.late_penalty_percent || 0}%</span>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Max Late Days</Box>
                <span>{assignment.max_late_days || "Unlimited"}</span>
              </Box>
            </>
          )}
          <Separator />
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Resubmission</Box>
            <span>
              {assignment.allow_resubmission ? "Allowed" : "Not Allowed"}
            </span>
          </Box>
          {assignment.created_by_profile && (
            <>
              <Separator />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Assigned By</Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <PersonIcon sx={{ height: 12, width: 12 }} />
                  {assignment.created_by_profile.full_name}
                </Box>
              </Box>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
