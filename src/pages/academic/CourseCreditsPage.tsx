/**
 * Course Credits Page
 * Manage course enrollments, GPA, and transcript requests
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import GradeIcon from "@mui/icons-material/Grade";
import DescriptionIcon from "@mui/icons-material/Description";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudentEnrollments, useStudentGPA, useTranscriptRequests } from "@/hooks/useCourseCredits";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface CourseEnrollment { id: string; enrollment_status?: string; letter_grade?: string; course?: { code?: string; name?: string; credit_hours?: number } }
interface GPARecord { id: string; gpa_type?: string; gpa?: number; credits_earned?: number; credits_attempted?: number; academic_standing?: string }
interface TranscriptRequest { id: string; transcript_type?: string; status?: string; copies_requested?: number; fee_amount?: number }

export default function CourseCreditsPage() {
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth(); // Renamed error to authError to avoid conflict
  const { data: enrollments, isLoading: enrLoading, error: enrError } = useStudentEnrollments(user?.id);
  const { data: gpaRecords, isLoading: gpaLoading, error: gpaError } = useStudentGPA(user?.id);
  const { data: transcripts, isLoading: transcriptLoading, error: transcriptError } = useTranscriptRequests(user?.id);

  const isLoading = enrLoading || gpaLoading || transcriptLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  // Error state
  if (authError || enrError || gpaError || transcriptError) {
    return (
      <ErrorState
        error={authError || enrError || gpaError || transcriptError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedEnrollments = (enrollments || []) as CourseEnrollment[];
  const typedGPA = (gpaRecords || []) as GPARecord[];
  const typedTranscripts = (transcripts || []) as TranscriptRequest[];
  const completed = typedEnrollments.filter(e => e.enrollment_status === "completed");
  const totalCredits = completed.reduce((s, e) => s + (e.course?.credit_hours || 0), 0);
  const cumulativeGPA = typedGPA.find(g => g.gpa_type === "cumulative");

  const statusColors: Record<string, string> = { enrolled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800", dropped: "bg-gray-100 text-gray-800", withdrawn: "bg-yellow-100 text-yellow-800" };
  const transcriptStatusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", processing: "bg-blue-100 text-blue-800", ready: "bg-green-100 text-green-800", delivered: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Course Credits" description="View enrollments and GPA" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Enrollments</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEnrollments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Credits Earned</CardTitle>
            <GradeIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalCredits}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cumulative GPA</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{cumulativeGPA?.gpa?.toFixed(2) || "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Transcripts</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedTranscripts.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="enrollments" className="space-y-4">
        <TabsList><TabsTrigger value="enrollments">Enrollments</TabsTrigger><TabsTrigger value="gpa">GPA</TabsTrigger><TabsTrigger value="transcripts">Transcripts</TabsTrigger></TabsList>

        <TabsContent value="enrollments">
          <Card>
            <CardHeader><CardTitle>Course Enrollments</CardTitle><CardDescription>{typedEnrollments.length} courses</CardDescription></CardHeader>
            <CardContent>
              {typedEnrollments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course</TableHead><TableHead className="text-center">Credits</TableHead><TableHead className="text-center">Grade</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEnrollments.slice(0, 15).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.course?.code || "-"}</TableCell>
                        <TableCell>{e.course?.name || "-"}</TableCell>
                        <TableCell className="text-center">{e.course?.credit_hours || 0}</TableCell>
                        <TableCell className="text-center">{e.letter_grade || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[e.enrollment_status || ""] || ""}>{e.enrollment_status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={SchoolIcon}
                  title="No enrollments"
                  description="Student is not enrolled in any courses."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gpa">
          <Card>
            <CardHeader><CardTitle>GPA Records</CardTitle></CardHeader>
            <CardContent>
              {typedGPA.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead className="text-center">GPA</TableHead><TableHead className="text-center">Credits Earned</TableHead><TableHead className="text-center">Credits Attempted</TableHead><TableHead className="text-center">Standing</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedGPA.map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="font-medium capitalize">{g.gpa_type || "-"}</TableCell>
                        <TableCell className="text-center font-bold">{g.gpa?.toFixed(2) || "-"}</TableCell>
                        <TableCell className="text-center">{g.credits_earned || 0}</TableCell>
                        <TableCell className="text-center">{g.credits_attempted || 0}</TableCell>
                        <TableCell className="text-center"><Badge className="capitalize">{g.academic_standing?.replace("_", " ") || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={GradeIcon}
                  title="No GPA records"
                  description="No GPA calculations found for this student."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transcripts">
          <Card>
            <CardHeader><CardTitle>Transcript Requests</CardTitle></CardHeader>
            <CardContent>
              {typedTranscripts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead className="text-center">Copies</TableHead><TableHead className="text-center">Fee</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTranscripts.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium capitalize">{t.transcript_type || "-"}</TableCell>
                        <TableCell className="text-center">{t.copies_requested || 1}</TableCell>
                        <TableCell className="text-center">${t.fee_amount || 0}</TableCell>
                        <TableCell className="text-center"><Badge className={transcriptStatusColors[t.status || ""] || ""}>{t.status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={DescriptionIcon}
                  title="No transcripts"
                  description="No transcript requests have been made."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
