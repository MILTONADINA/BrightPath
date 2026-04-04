/**
 * Student Assignments - Stats Overview Cards
 * Extracted from StudentAssignments.tsx for file size compliance
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";

interface AssignmentStats {
  total: number;
  pending: number;
  submitted: number;
  graded: number;
  overdue: number;
}

interface StudentAssignmentStatsCardsProps {
  stats: AssignmentStats;
}

export function StudentAssignmentStatsCards({ stats }: StudentAssignmentStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Assignments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
        </CardContent>
      </Card>

      <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Pending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.pending}</Box>
          {stats.overdue > 0 && (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>
              {stats.overdue} overdue
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Submitted
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.submitted}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Graded
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.graded}</Box>
          {stats.total > 0 && (
            <Progress
              value={(stats.graded / stats.total) * 100}
              sx={{ mt: 1, height: 4 }}
            />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
