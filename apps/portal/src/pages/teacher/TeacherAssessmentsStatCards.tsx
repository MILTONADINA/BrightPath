/**
 * Stat cards for Teacher Assessments page
 */

import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TeacherAssessmentsStatCardsProps {
  totalAssessments: number;
  draftCount: number;
  publishedCount: number;
  coursesCount: number;
}

export function TeacherAssessmentsStatCards({
  totalAssessments,
  draftCount,
  publishedCount,
  coursesCount,
}: TeacherAssessmentsStatCardsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
            Total Assessments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalAssessments}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
            Draft
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{draftCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
            Published
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{publishedCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
            Courses
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{coursesCount}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
