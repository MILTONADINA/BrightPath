/**
 * Assignment Submissions
 * View and grade assignment submissions
 */

import { useState } from "react";

import AssignmentIcon from "@mui/icons-material/Assignment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import GradeIcon from "@mui/icons-material/Grade";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAssignmentSubmissions, useGradeSubmission } from "@/hooks/queries/useLMS";
import { format } from "date-fns";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";

import Box from "@mui/material/Box";

interface Submission { id: string; student_name: string; submitted_at: string; status: string; score?: number; max_score?: number; feedback?: string; file_urls?: string[]; submission_text?: string; }

export default function AssignmentSubmissions() {

  const [assignmentId, setAssignmentId] = useState("");
  const [gradeDialog, setGradeDialog] = useState<{ show: boolean; submission?: Submission }>({ show: false });
  const [gradeInput, setGradeInput] = useState({ score: 0, feedback: "" });

  const { data: submissions, isLoading, error: submissionsError, refetch: refetchSubmissions } = useAssignmentSubmissions(assignmentId);
  const gradeSubmission = useGradeSubmission();

  const typedSubmissions = (submissions || []) as unknown as Submission[];
  const graded = typedSubmissions.filter(s => s.score !== null && s.score !== undefined);
  const pending = typedSubmissions.filter(s => s.score === null || s.score === undefined);

  // The LMS submission-grading endpoint (POST /lms/submissions/:id/grade) is not
  // yet built on the backend (needs an owner-gated DB migration). Keep the
  // listing visible but block grading so a click can never fire the 404.
  const gradingUnavailable = true;

  const handleGrade = () => {
    if (!gradingUnavailable && gradeDialog.submission) {
      gradeSubmission.mutate(
        { submissionId: gradeDialog.submission.id, input: gradeInput },
        { onSuccess: () => { setGradeDialog({ show: false }); setGradeInput({ score: 0, feedback: "" }); } }
      );
    }
  };

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { submitted: "secondary", graded: "success", late: "warning", missing: "destructive" };

  // INV-TRUTH-001: a failed submissions read is not zero total/graded/pending,
  // a 0% average, or proof that no student submitted work.
  if (assignmentId && submissionsError) {
    return <><LmsOfflineBanner /><ErrorState error={submissionsError} title="Failed to load submissions"
      retry={() => void refetchSubmissions()} /></>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader title="Assignment Submissions" description="View and grade student submissions" />

      <Alert severity="info">
        <AlertTitle>Coming soon</AlertTitle>
        Grading LMS submissions is not yet available. You can review submissions
        below; saving grades will be enabled in an upcoming release.
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Assignment ID</Label>
        <Input value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} placeholder="Enter assignment ID to view submissions..." />
      </Box>

      {assignmentId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {assignmentId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Submissions</CardTitle>
                <AssignmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSubmissions.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Graded</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{graded.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{pending.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average Score</CardTitle>
                <GradeIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{graded.length > 0 ? (graded.reduce((sum, s) => sum + (Number(s.score) || 0), 0) / graded.length).toFixed(1) : 0}%</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Submissions</CardTitle><CardDescription>{typedSubmissions.length} submissions</CardDescription></CardHeader>
            <CardContent>
              {typedSubmissions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Submitted</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Score</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSubmissions.map((sub) => (
                      <TableRow key={sub.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{sub.student_name}</TableCell>
                        <TableCell>{format(new Date(sub.submitted_at), "MMM d, yyyy HH:mm")}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[sub.status] || "outline"}>{sub.status}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{sub.score !== null && sub.score !== undefined ? `${sub.score}/${sub.max_score || 100}` : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'right' }}><Button size="sm" variant="ghost" disabled={gradingUnavailable} onClick={() => { setGradeDialog({ show: true, submission: sub }); setGradeInput({ score: sub.score || 0, feedback: sub.feedback || "" }); }}><GradeIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Grade</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No submissions</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!assignmentId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <AssignmentIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Assignment ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter an assignment ID above to view submissions.</Box>
          </CardContent>
        </Card>
      )}

      <Dialog open={gradeDialog.show} onOpenChange={(open) => setGradeDialog({ show: open })}>
        <DialogContent>
          <DialogHeader><DialogTitle>Grade Submission - {gradeDialog.submission?.student_name}</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Score</Label><Input type="number" min={0} max={100} value={gradeInput.score} onChange={(e) => setGradeInput({ ...gradeInput, score: parseInt(e.target.value) || 0 })} /></Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Feedback</Label><Textarea value={gradeInput.feedback} onChange={(e) => setGradeInput({ ...gradeInput, feedback: e.target.value })} placeholder="Enter feedback..." rows={4} /></Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeDialog({ show: false })}>Cancel</Button>
            <Button onClick={handleGrade} disabled={gradingUnavailable || gradeSubmission.isPending}>{gradeSubmission.isPending ? "Saving..." : "Save Grade"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
