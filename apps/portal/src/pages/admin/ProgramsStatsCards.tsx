/**
 * Programs Stats Cards
 * Summary statistics for academic programs management
 */

import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface ProgramsStatsCardsProps {
  totalPrograms: number;
  activePrograms: number;
  totalEnrollments: number;
  programTypes: number;
}

export function ProgramsStatsCards({
  totalPrograms,
  activePrograms,
  totalEnrollments,
  programTypes,
}: ProgramsStatsCardsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardDescription>Total Programs</CardDescription></CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{totalPrograms}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardDescription>Active Programs</CardDescription></CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>
            {activePrograms}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardDescription>Total Enrollments</CardDescription></CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>
            {totalEnrollments}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardDescription>Program Types</CardDescription></CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
            {programTypes}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
