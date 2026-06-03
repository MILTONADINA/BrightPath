import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface DepartmentGradesSummaryCardsProps {
  pendingCount: number;
  selectedCount: number;
  assessmentCount: number;
}

export function DepartmentGradesSummaryCards({
  pendingCount,
  selectedCount,
  assessmentCount,
}: DepartmentGradesSummaryCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Verification</CardTitle>
          <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Awaiting HOD review
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Selected</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{selectedCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Ready to verify
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments</CardTitle>
          <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {assessmentCount}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Unique assessments
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
