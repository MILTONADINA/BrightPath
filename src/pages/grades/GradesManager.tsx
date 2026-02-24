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

interface Grade { id: string; assessment_name: string; assessment_type?: string; score: number; max_score: number; status?: string; date_assessed?: string; grade_letter?: string; }

export default function GradesManager() {
  const { t } = useTranslation('pages');
  const { data: grades, isLoading, error: gradesError } = useGrades();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Grades Manager" description="View and manage student grades" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Grades</CardTitle>
            <GradeIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedGrades.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <PublishIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{published.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <DraftsIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{drafts.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Score</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{avgScore}%</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Grades</CardTitle><CardDescription>{typedGrades.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedGrades.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Assessment</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Score</TableHead><TableHead>Grade</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGrades.slice(0, 30).map((grade) => (
                  <TableRow key={grade.id}>
                    <TableCell className="font-medium">{grade.assessment_name}</TableCell>
                    <TableCell><Badge className={typeColors[grade.assessment_type || ""] || ""}>{grade.assessment_type || "N/A"}</Badge></TableCell>
                    <TableCell className="text-center">{grade.score}/{grade.max_score}</TableCell>
                    <TableCell>{grade.grade_letter || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[grade.status || ""] || ""}>{grade.status || "draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><GradeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No grades</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
