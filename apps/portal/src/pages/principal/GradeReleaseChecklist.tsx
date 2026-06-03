import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";

interface GradeReleaseChecklistProps {
  currentTerm: unknown;
  totalCount: number;
  gradeStatsLength: number;
  totalStudents: number;
  progressPercent: number;
}

export function GradeReleaseChecklist({
  currentTerm,
  totalCount,
  gradeStatsLength,
  totalStudents,
  progressPercent,
}: GradeReleaseChecklistProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Release Readiness Checklist</CardTitle>
        <CardDescription>Prerequisites should be satisfied before release</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="span" sx={{ fontSize: '0.875rem' }}>Current Term Set</Box>
          <Badge variant="outline" sx={{ gap: 0.5 }}>
            {currentTerm ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> Complete</>
            ) : (
              <><ErrorIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> Not Set</>
            )}
          </Badge>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="span" sx={{ fontSize: '0.875rem' }}>Assessments Created</Box>
          <Badge variant="outline" sx={{ gap: 0.5 }}>
            {totalCount > 0 ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> {totalCount} assessments</>
            ) : (
              <><ErrorIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> None</>
            )}
          </Badge>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="span" sx={{ fontSize: '0.875rem' }}>Grades Entered</Box>
          <Badge variant="outline" sx={{ gap: 0.5 }}>
            {gradeStatsLength > 0 ? (
              <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> In Progress</>
            ) : (
              <><AccessTimeIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> Pending</>
            )}
          </Badge>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="span" sx={{ fontSize: '0.875rem' }}>Active Students</Box>
          <Badge variant="outline" sx={{ gap: 0.5 }}>
            <PeopleIcon sx={{ height: 12, width: 12 }} /> {totalStudents} students
          </Badge>
        </Box>

        {/* Progress Bar */}
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Release Progress</Box>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{progressPercent.toFixed(0)}%</Box>
          </Box>
          <Progress value={progressPercent} sx={{ height: 8 }} />
        </Box>
      </CardContent>
    </Card>
  );
}
