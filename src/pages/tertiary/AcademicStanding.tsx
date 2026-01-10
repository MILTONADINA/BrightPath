/**
 * Academic Standing & GPA
 * View GPA records and academic standing for tertiary students
 */

import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import WarningIcon from "@mui/icons-material/Warning";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentGPARecords } from "@/hooks/useGrades";
import { useTranslation } from "react-i18next";

interface GPARecord {
  id: string;
  gpa_type: "term" | "cumulative" | "major";
  gpa: number;
  credits_attempted: number;
  credits_earned: number;
  quality_points: number;
  academic_standing: "good" | "probation" | "suspension" | "dean_list" | "president_list";
  term_name?: string;
  calculated_at: string;
  terms?: { name: string } | null;
}

const standingConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  good: { label: "Good Standing", color: "bg-green-100 text-green-800", icon: SchoolIcon },
  probation: { label: "Academic Probation", color: "bg-yellow-100 text-yellow-800", icon: WarningIcon },
  suspension: { label: "Academic Suspension", color: "bg-red-100 text-red-800", icon: WarningIcon },
  dean_list: { label: "Dean's List", color: "bg-blue-100 text-blue-800", icon: EmojiEventsIcon },
  president_list: { label: "President's List", color: "bg-purple-100 text-purple-800", icon: EmojiEventsIcon },
};

export default function AcademicStanding() {
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth();

  // Use existing hook instead of inline query
  const { data: gpaRecordsData, isLoading, error: gpaRecordsDataError } = useStudentGPARecords(user?.id);
  
  // Transform data to include term_name from joined terms
  const gpaRecords: GPARecord[] = (gpaRecordsData || []).map((record: GPARecord) => ({
    ...record,
    term_name: record.terms?.name,
  }));


  const cumulativeGPA = gpaRecords?.find((r) => r.gpa_type === "cumulative");
  const termGPAs = gpaRecords?.filter((r) => r.gpa_type === "term") || [];
  const currentStanding = cumulativeGPA?.academic_standing || "good";
  const standingInfo = standingConfig[currentStanding];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Standing"
        description="View your GPA and academic performance"
      />

      {/* Current Standing Card */}
      <Card className={`border-2 ${currentStanding === "good" ? "border-green-200" : currentStanding.includes("list") ? "border-blue-200" : "border-yellow-200"}`}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Current Standing</CardTitle>
              <CardDescription>Based on cumulative GPA</CardDescription>
            </div>
            <Badge className={standingInfo?.color || "bg-gray-100"}>
              {standingInfo?.label || "Unknown"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-4">
            <div className="text-center">
              <div className="text-4xl font-bold text-primary">
                {cumulativeGPA?.gpa?.toFixed(2) || "0.00"}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Cumulative GPA</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">
                {cumulativeGPA?.credits_earned || 0}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Credits Earned</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">
                {cumulativeGPA?.credits_attempted || 0}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Credits Attempted</p>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">
                {cumulativeGPA?.quality_points?.toFixed(1) || 0}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Quality Points</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* GPA Scale Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUpIcon className="h-5 w-5" />
            GPA Scale Reference
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-5">
            {[
              { grade: "A", points: "4.0", range: "90-100%" },
              { grade: "B", points: "3.0", range: "80-89%" },
              { grade: "C", points: "2.0", range: "70-79%" },
              { grade: "D", points: "1.0", range: "60-69%" },
              { grade: "F", points: "0.0", range: "Below 60%" },
            ].map((item) => (
              <div key={item.grade} className="text-center p-3 border rounded">
                <div className="text-xl font-bold">{item.grade}</div>
                <div className="text-sm text-muted-foreground">{item.points} pts</div>
                <div className="text-xs text-muted-foreground">{item.range}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Term GPA History */}
      <Card>
        <CardHeader>
          <CardTitle>Term GPA History</CardTitle>
          <CardDescription>Your academic performance by semester</CardDescription>
        </CardHeader>
        <CardContent>
          {termGPAs.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead className="text-center">GPA</TableHead>
                  <TableHead className="text-center">Credits Earned</TableHead>
                  <TableHead className="text-center">Credits Attempted</TableHead>
                  <TableHead className="text-center">Standing</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {termGPAs.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">
                      {record.term_name || "Unknown Term"}
                    </TableCell>
                    <TableCell className="text-center font-mono">
                      {record.gpa?.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-center">{record.credits_earned}</TableCell>
                    <TableCell className="text-center">{record.credits_attempted}</TableCell>
                    <TableCell className="text-center">
                      <Badge className={standingConfig[record.academic_standing]?.color || "bg-gray-100"}>
                        {standingConfig[record.academic_standing]?.label || record.academic_standing}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingUpIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No term GPA records yet</p>
              <p className="text-sm mt-2">Complete courses to see your GPA history</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
