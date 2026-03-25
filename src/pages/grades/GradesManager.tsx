/**
 * Grades Manager
 * View and manage student grades
 */

import GradeIcon from "@mui/icons-material/Grade";
import { ErrorState } from "@/components/shared/ErrorState";
import AssignmentIcon from "@mui/icons-material/Assignment";
import PublishIcon from "@mui/icons-material/Publish";
import DraftsIcon from "@mui/icons-material/Drafts";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGrades } from "@/hooks/useGrades";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Grade { id: string; assessment_name: string; assessment_type?: string; score: number; max_score: number; status?: string; date_assessed?: string; grade_letter?: string; }

export default function GradesManager() {
  const { t } = useTranslation('pages');
  const { data: grades, isLoading, error: gradesError } = useGrades();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (gradesError) {
    return (
      <ErrorState
        error={gradesError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedGrades = (grades || []) as Grade[];
  const published = typedGrades.filter(g => g.status === "published");
  const drafts = typedGrades.filter(g => g.status === "draft");
  const avgScore = typedGrades.length > 0 ? (typedGrades.reduce((s, g) => s + (g.score / g.max_score) * 100, 0) / typedGrades.length).toFixed(1) : "0";

  const statusColors: Record<string, string> = { draft: "bg-yellow-100 text-yellow-800", published: "bg-green-100 text-green-800", verified: "bg-blue-100 text-blue-800" };
  const typeColors: Record<string, string> = { exam: "bg-red-100 text-red-800", test: "bg-purple-100 text-purple-800", quiz: "bg-blue-100 text-blue-800", homework: "bg-green-100 text-green-800", project: "bg-orange-100 text-orange-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grades Manager" description="View and manage student grades" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Grades</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGrades.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <PublishIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts</CardTitle>
            <DraftsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{drafts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Score</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{avgScore}%</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Grades</CardTitle><CardDescription>{typedGrades.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedGrades.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Assessment</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Score</TableHead><TableHead>Grade</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGrades.slice(0, 30).map((grade) => (
                  <TableRow key={grade.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{grade.assessment_name}</TableCell>
                    <TableCell><Badge className={typeColors[grade.assessment_type || ""] || ""}>{grade.assessment_type || "N/A"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{grade.score}/{grade.max_score}</TableCell>
                    <TableCell>{grade.grade_letter || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[grade.status || ""] || ""}>{grade.status || "draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GradeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No grades</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
