/**
 * Grade Scale Snapshot Page
 * View and manage grade scale settings
 */

import GradeIcon from "@mui/icons-material/Grade";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGradeScaleSnapshot } from "@/hooks/useGradeScaleSnapshot";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface GradeScaleItem { grade: string; minScore: number; maxScore: number; points: number; description: string }

export default function GradeScaleSnapshotPage() {
  const { t } = useTranslation('pages');
  const { fetchSnapshot, error } = useGradeScaleSnapshot();

  const { data: gradeScale, isLoading, error: gradeScaleError } = useQuery({
    queryKey: ["grade-scale-current"],
    queryFn: () => fetchSnapshot("current"),
  });

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedGrades = (gradeScale || []) as GradeScaleItem[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Scale" description="View grade scale configuration" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Grades</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGrades.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Highest</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedGrades[0]?.grade || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pass Mark</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedGrades.length > 0 ? `${typedGrades[typedGrades.length - 1]?.minScore}%` : "-"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Grade Scale</CardTitle><CardDescription>{typedGrades.length} grade levels</CardDescription></CardHeader>
        <CardContent>
          {typedGrades.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Grade</TableHead><TableHead sx={{ textAlign: 'center' }}>Min Score</TableHead><TableHead sx={{ textAlign: 'center' }}>Max Score</TableHead><TableHead sx={{ textAlign: 'center' }}>Points</TableHead><TableHead>Description</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGrades.map((g) => (
                  <TableRow key={g.grade}>
                    <TableCell sx={{ fontWeight: 500 }}><Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{g.grade}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{g.minScore}%</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{g.maxScore}%</TableCell>
                    <TableCell sx={{ textAlign: 'center', fontWeight: 500 }}>{g.points}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{g.description || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GradeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No grade scale configured</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
