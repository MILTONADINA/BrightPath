import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import SchoolIcon from "@mui/icons-material/School";
import VisibilityIcon from "@mui/icons-material/Visibility";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
import type { RiskLevel, StudentRiskScore } from "@/hooks/useRiskAnalytics";

const riskLevelBadgeVariants: Record<
  RiskLevel,
  "destructive" | "default" | "secondary" | "outline"
> = {
  critical: "destructive",
  high: "destructive",
  moderate: "default",
  low: "secondary",
};

export function StudentRiskCard({ score }: { score: StudentRiskScore }) {
  const metrics = score.metrics || {};

  return (
    <Card>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle sx={{ fontSize: '1rem' }}>
              {score.student?.first_name} {score.student?.last_name}
            </CardTitle>
            <CardDescription>
              {score.student?.admission_number}
              {score.student?.class?.name && ` • ${score.student.class.name}`}
            </CardDescription>
          </div>
          <Badge variant={riskLevelBadgeVariants[score.risk_level]}>
            {score.risk_level}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
            <span>Overall Risk</span>
            <Box component="span" sx={{ fontWeight: 500 }}>{Math.round(score.overall_risk_score ?? 0)}%</Box>
          </Box>
          <Progress value={score.overall_risk_score ?? 0} sx={{ height: 8 }} />
        </div>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, fontSize: '0.75rem' }}>
          <Box sx={{ textAlign: 'center' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>{Math.round(score.attendance_risk ?? 0)}%</Box>
            <Box sx={{ color: 'text.secondary' }}>Attendance</Box>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <SchoolIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>{Math.round(score.grade_risk ?? 0)}%</Box>
            <Box sx={{ color: 'text.secondary' }}>Grades</Box>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <AssignmentIcon sx={{ height: 16, width: 16, mx: 'auto', mb: 0.5, color: 'text.secondary' }} />
            <Box sx={{ fontWeight: 500 }}>{Math.round(score.assignment_risk ?? 0)}%</Box>
            <Box sx={{ color: 'text.secondary' }}>Assignments</Box>
          </Box>
        </Box>
        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', borderTop: 1, borderColor: 'divider', pt: 1 }}>
          {metrics.attendance_rate !== undefined && <div>Attendance: {metrics.attendance_rate.toFixed(1)}%</div>}
          {metrics.grade_avg !== undefined && <div>Grade Avg: {metrics.grade_avg.toFixed(1)}</div>}
          {metrics.missing_assignments !== undefined && (
            <div>Missing Work: {metrics.missing_assignments}/{metrics.total_assignments}</div>
          )}
        </Box>
        <Button variant="outline" size="sm" sx={{ width: '100%' }}>
          <VisibilityIcon sx={{ height: 16, width: 16, mr: 1 }} />
          View Student Profile
        </Button>
      </CardContent>
    </Card>
  );
}
