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
import Box from "@mui/material/Box";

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
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Course Credits" description="View enrollments and GPA" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Enrollments</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedEnrollments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Credits Earned</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalCredits}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Cumulative GPA</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{cumulativeGPA?.gpa?.toFixed(2) || "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Transcripts</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedTranscripts.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="enrollments" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="enrollments">Enrollments</TabsTrigger><TabsTrigger value="gpa">GPA</TabsTrigger><TabsTrigger value="transcripts">Transcripts</TabsTrigger></TabsList>

        <TabsContent value="enrollments">
          <Card>
            <CardHeader><CardTitle>Course Enrollments</CardTitle><CardDescription>{typedEnrollments.length} courses</CardDescription></CardHeader>
            <CardContent>
              {typedEnrollments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits</TableHead><TableHead sx={{ textAlign: 'center' }}>Grade</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEnrollments.slice(0, 15).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{e.course?.code || "-"}</TableCell>
                        <TableCell>{e.course?.name || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{e.course?.credit_hours || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{e.letter_grade || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[e.enrollment_status || ""] || ""}>{e.enrollment_status || "-"}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>GPA</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits Earned</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits Attempted</TableHead><TableHead sx={{ textAlign: 'center' }}>Standing</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedGPA.map((g) => (
                      <TableRow key={g.id}>
                        <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{g.gpa_type || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{g.gpa?.toFixed(2) || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{g.credits_earned || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{g.credits_attempted || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge sx={{ textTransform: 'capitalize' }}>{g.academic_standing?.replace("_", " ") || "-"}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Copies</TableHead><TableHead sx={{ textAlign: 'center' }}>Fee</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTranscripts.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{t.transcript_type || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{t.copies_requested || 1}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>${t.fee_amount || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={transcriptStatusColors[t.status || ""] || ""}>{t.status || "-"}</Badge></TableCell>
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
    </Box>
  );
}
