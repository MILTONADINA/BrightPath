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
import type { TranscriptRequest } from "@/hooks/useCourseCredits";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

import Box from "@mui/material/Box";

interface CourseEnrollment { id: string; enrollment_status?: string; letter_grade?: string; course?: { code?: string; name?: string; credit_hours?: number } }
interface GPARecord { id: string; gpa_type?: string; gpa?: number; credits_earned?: number; credits_attempted?: number; academic_standing?: string }

export default function CourseCreditsPage() {
  const { user, error: authError } = useAuth(); // Renamed error to authError to avoid conflict
  const { data: enrollments, isLoading: enrLoading, error: enrError, hasNextPage: enrHasNext, isFetchingNextPage: enrFetchingNext, fetchNextPage: enrFetchNext, total: enrTotal, complete: enrComplete } = useStudentEnrollments(user?.id);
  const { data: gpaRecords, isLoading: gpaLoading, error: gpaError } = useStudentGPA(user?.id);
  const { data: transcripts, isLoading: transcriptLoading, error: transcriptError } = useTranscriptRequests(user?.id);

  const isLoading = enrLoading || gpaLoading || transcriptLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const typedTranscripts: TranscriptRequest[] = transcripts || [];
  const completed = typedEnrollments.filter(e => e.enrollment_status === "completed");
  const totalCredits = completed.reduce((s, e) => s + (e.course?.credit_hours || 0), 0);
  const cumulativeGPA = typedGPA.find(g => g.gpa_type === "cumulative");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { enrolled: "secondary", completed: "success", failed: "destructive", dropped: "outline", withdrawn: "warning" };
  const transcriptStatusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", processing: "secondary", ready: "success", delivered: "outline" };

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{enrComplete === false ? '—' : totalCredits}</Box></CardContent>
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
            <CardHeader><CardTitle>Course Enrollments</CardTitle><CardDescription>{enrTotal ?? typedEnrollments.length} courses</CardDescription></CardHeader>
            <CardContent>
              {typedEnrollments.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Course</TableHead><TableHead sx={{ textAlign: 'center' }}>Credits</TableHead><TableHead sx={{ textAlign: 'center' }}>Grade</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEnrollments.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{e.course?.code || "-"}</TableCell>
                        <TableCell>{e.course?.name || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{e.course?.credit_hours || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{e.letter_grade || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[e.enrollment_status || ""]}>{e.enrollment_status || "-"}</Badge></TableCell>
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
              {enrHasNext && (
                <Button variant="outline" sx={{ mt: 2 }} disabled={enrFetchingNext} onClick={() => void enrFetchNext()}>
                  Load more
                </Button>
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
                  {/* INV-MONEY-001/INV-VERIFY-013: the real TranscriptRequest
                      contract carries neither copies nor a fee/currency. The
                      old columns manufactured one copy and a literal $0. */}
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTranscripts.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{t.transcript_type || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={transcriptStatusColors[t.status || ""]}>{t.status || "-"}</Badge></TableCell>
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
