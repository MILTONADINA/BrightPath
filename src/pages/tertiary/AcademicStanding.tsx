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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Academic Standing"
        description="View your GPA and academic performance"
      />

      {/* Current Standing Card */}
      <Card className={`border-2 ${currentStanding === "good" ? "border-green-200" : currentStanding.includes("list") ? "border-blue-200" : "border-yellow-200"}`}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Current Standing</CardTitle>
              <CardDescription>Based on cumulative GPA</CardDescription>
            </div>
            <Badge className={standingInfo?.color || "bg-gray-100"}>
              {standingInfo?.label || "Unknown"}
            </Badge>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 3 }}>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ fontSize: '2.25rem', fontWeight: 700, color: 'primary.main' }}>
                {cumulativeGPA?.gpa?.toFixed(2) || "0.00"}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Cumulative GPA</Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {cumulativeGPA?.credits_earned || 0}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Credits Earned</Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {cumulativeGPA?.credits_attempted || 0}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Credits Attempted</Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {cumulativeGPA?.quality_points?.toFixed(1) || 0}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Quality Points</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* GPA Scale Reference */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUpIcon sx={{ height: 20, width: 20 }} />
            GPA Scale Reference
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 1 }}>
            {[
              { grade: "A", points: "4.0", range: "90-100%" },
              { grade: "B", points: "3.0", range: "80-89%" },
              { grade: "C", points: "2.0", range: "70-79%" },
              { grade: "D", points: "1.0", range: "60-69%" },
              { grade: "F", points: "0.0", range: "Below 60%" },
            ].map((item) => (
              <Box key={item.grade} sx={{ textAlign: 'center', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{item.grade}</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.points} pts</Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{item.range}</Box>
              </Box>
            ))}
          </Box>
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
                  <TableHead sx={{ textAlign: 'center' }}>GPA</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Credits Earned</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Credits Attempted</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Standing</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {termGPAs.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {record.term_name || "Unknown Term"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center', fontFamily: 'monospace' }}>
                      {record.gpa?.toFixed(2)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{record.credits_earned}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{record.credits_attempted}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge className={standingConfig[record.academic_standing]?.color || "bg-gray-100"}>
                        {standingConfig[record.academic_standing]?.label || record.academic_standing}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <TrendingUpIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No term GPA records yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Complete courses to see your GPA history</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
