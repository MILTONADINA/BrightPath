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

interface GradeScaleItem { grade: string; minScore: number; maxScore: number; points: number; description: string }

export default function GradeScaleSnapshotPage() {
  const { t } = useTranslation('pages');
  const { fetchSnapshot, error } = useGradeScaleSnapshot();

  const { data: gradeScale, isLoading, error: gradeScaleError } = useQuery({
    queryKey: ["grade-scale-current"],
    queryFn: () => fetchSnapshot("current"),
  });

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Grade Scale" description="View grade scale configuration" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Grades</CardTitle>
            <GradeIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedGrades.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Highest</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedGrades[0]?.grade || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pass Mark</CardTitle>
            <GradeIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedGrades.length > 0 ? `${typedGrades[typedGrades.length - 1]?.minScore}%` : "-"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Grade Scale</CardTitle><CardDescription>{typedGrades.length} grade levels</CardDescription></CardHeader>
        <CardContent>
          {typedGrades.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Grade</TableHead><TableHead className="text-center">Min Score</TableHead><TableHead className="text-center">Max Score</TableHead><TableHead className="text-center">Points</TableHead><TableHead>Description</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGrades.map((g) => (
                  <TableRow key={g.grade}>
                    <TableCell className="font-medium"><Badge className="bg-blue-100 text-blue-800">{g.grade}</Badge></TableCell>
                    <TableCell className="text-center">{g.minScore}%</TableCell>
                    <TableCell className="text-center">{g.maxScore}%</TableCell>
                    <TableCell className="text-center font-medium">{g.points}</TableCell>
                    <TableCell className="text-muted-foreground">{g.description || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><GradeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No grade scale configured</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
