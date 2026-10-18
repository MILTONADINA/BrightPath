/**
 * Grades Summary Cards — overall average, grade, and total count
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import DescriptionIcon from "@mui/icons-material/Description";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
import type { OverallStats } from "./gradeUtils";

interface GradesSummaryCardsProps {
  overallStats: OverallStats;
  subjectCount: number;
}

export function GradesSummaryCards({ overallStats, subjectCount }: GradesSummaryCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overall Average</CardTitle>
          <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.average}%</Box>
          <Progress value={overallStats.average} sx={{ mt: 1, height: 8 }} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overall Grade</CardTitle>
          <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          {/* No tenant scale configured -> no band label. The page used to
              print one from a private ladder no school set up. */}
          <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.grade ?? '—'}</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
            Based on {subjectCount} subjects
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Grades</CardTitle>
          <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{overallStats.totalGrades}</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
            Released assessments
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
