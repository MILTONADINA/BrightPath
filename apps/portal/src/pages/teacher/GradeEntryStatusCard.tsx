import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { onActivate } from "@/lib/a11y/activate";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EditIcon from "@mui/icons-material/Edit";
import SchoolIcon from "@mui/icons-material/School";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface Assessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date?: string | null;
}

interface GradeEntryStatusCardProps {
  assessments: Assessment[];
  gradeStatus?: Map<string, number> | null;
  studentCount: number;
  classId: string;
  subjectId: string;
  onNavigate: (path: string) => void;
}

export function GradeEntryStatusCard({
  assessments,
  gradeStatus,
  studentCount,
  classId,
  subjectId,
  onNavigate,
}: GradeEntryStatusCardProps) {
  const getStatusBadge = (assessmentId: string) => {
    const gradeCount = gradeStatus?.get(assessmentId) || 0;
    const total = studentCount || 0;

    if (gradeCount === 0) {
      return <Badge variant="secondary"><AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Not Started</Badge>;
    } else if (gradeCount >= total && total > 0) {
      return <Badge variant="default" sx={{ bgcolor: 'success.main' }}><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Complete</Badge>;
    } else {
      return <Badge variant="default"><EditIcon sx={{ height: 12, width: 12, mr: 0.5 }} />{gradeCount}/{total} Entered</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SchoolIcon sx={{ height: 20, width: 20 }} />
          Grade Entry Status
        </CardTitle>
        <CardDescription>Overview of grade entry progress</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {assessments.map((assessment) => (
            <Box
              key={assessment.id}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, cursor: 'pointer', transition: 'background-color 0.2s' }}
              onClick={() => onNavigate(
                `/teacher/grade-entry/${assessment.id}?class=${classId}&subject=${subjectId}`
              )} role="button" tabIndex={0} onKeyDown={onActivate(() => { onNavigate(
                `/teacher/grade-entry/${assessment.id}?class=${classId}&subject=${subjectId}`
              ) })}>
              <Box>
                <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{assessment.type}</Badge>
                  <span>Max: {assessment.max_marks}</span>
                  {assessment.due_date && (
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                      {formatDbDate(assessment.due_date, "MMM d, yyyy")}
                    </Box>
                  )}
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {getStatusBadge(assessment.id)}
                <ArrowForwardIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
