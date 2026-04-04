/**
 * Child Assignments - Stats Overview Cards
 * Extracted from ChildAssignments.tsx for file size compliance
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

interface ChildAssignmentStatsCardsProps {
  stats: AssignmentStats;
}

export function ChildAssignmentStatsCards({ stats }: ChildAssignmentStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' }, display: 'grid', gap: 2 }}>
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
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Pending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
            {stats.pending}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Submitted
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
            {stats.submitted}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Graded
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
            {stats.graded}
          </Box>
          {stats.total > 0 && (
            <Progress
              value={(stats.graded / stats.total) * 100}
              sx={{ mt: 1, height: 4 }}
            />
          )}
        </CardContent>
      </Card>
      <Card className={stats.overdue > 0 ? "border-destructive" : ""}>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Overdue
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
            {stats.overdue}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
