/**
 * Assignment Submissions
 * View and grade assignment submissions
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import GradeIcon from "@mui/icons-material/Grade";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { useTranslation } from "react-i18next";

interface Submission { id: string; student_name: string; submitted_at: string; status: string; score?: number; max_score?: number; feedback?: string; file_urls?: string[]; submission_text?: string; }

export default function AssignmentSubmissions() {
  const { t } = useTranslation('pages');
  const [assignmentId, setAssignmentId] = useState("");
  const [gradeDialog, setGradeDialog] = useState<{ show: boolean; submission?: Submission }>({ show: false });
  const [gradeInput, setGradeInput] = useState({ score: 0, feedback: "" });

  const { data: submissions, isLoading, error: submissionsError } = useAssignmentSubmissions(assignmentId);
  const gradeSubmission = useGradeSubmission();

  const typedSubmissions = (submissions || []) as unknown as Submission[];
  const graded = typedSubmissions.filter(s => s.score !== null && s.score !== undefined);
  const pending = typedSubmissions.filter(s => s.score === null || s.score === undefined);

  const handleGrade = () => {
    if (gradeDialog.submission) {
      gradeSubmission.mutate(
        { submissionId: gradeDialog.submission.id, input: gradeInput },
        { onSuccess: () => { setGradeDialog({ show: false }); setGradeInput({ score: 0, feedback: "" }); } }
      );
    }
  };

  const statusColors: Record<string, string> = { submitted: "bg-blue-100 text-blue-800", graded: "bg-green-100 text-green-800", late: "bg-yellow-100 text-yellow-800", missing: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Assignment Submissions" description="View and grade student submissions" />

      <div className="space-y-2 max-w-md">
        <Label>Assignment ID</Label>
        <Input value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} placeholder="Enter assignment ID to view submissions..." />
      </div>

      {assignmentId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {assignmentId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Submissions</CardTitle>
                <AssignmentIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedSubmissions.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Graded</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{graded.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                <AccessTimeIcon className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-orange-600">{pending.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average Score</CardTitle>
                <GradeIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{graded.length > 0 ? (graded.reduce((sum, s) => sum + (s.score || 0), 0) / graded.length).toFixed(1) : 0}%</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Submissions</CardTitle><CardDescription>{typedSubmissions.length} submissions</CardDescription></CardHeader>
            <CardContent>
              {typedSubmissions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Submitted</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Score</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSubmissions.map((sub) => (
                      <TableRow key={sub.id}>
                        <TableCell className="font-medium">{sub.student_name}</TableCell>
                        <TableCell>{format(new Date(sub.submitted_at), "MMM d, yyyy HH:mm")}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[sub.status] || ""}>{sub.status}</Badge></TableCell>
                        <TableCell className="text-center font-bold">{sub.score !== null && sub.score !== undefined ? `${sub.score}/${sub.max_score || 100}` : "-"}</TableCell>
                        <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => { setGradeDialog({ show: true, submission: sub }); setGradeInput({ score: sub.score || 0, feedback: sub.feedback || "" }); }}><GradeIcon className="h-4 w-4 mr-1" />Grade</Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><AssignmentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No submissions</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!assignmentId && (
        <Card>
          <CardContent className="py-12 text-center">
            <AssignmentIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Assignment ID</h3>
            <p className="text-muted-foreground">Enter an assignment ID above to view submissions.</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={gradeDialog.show} onOpenChange={(open) => setGradeDialog({ show: open })}>
        <DialogContent>
          <DialogHeader><DialogTitle>Grade Submission - {gradeDialog.submission?.student_name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Score</Label><Input type="number" min={0} max={100} value={gradeInput.score} onChange={(e) => setGradeInput({ ...gradeInput, score: parseInt(e.target.value) || 0 })} /></div>
            <div className="space-y-2"><Label>Feedback</Label><Textarea value={gradeInput.feedback} onChange={(e) => setGradeInput({ ...gradeInput, feedback: e.target.value })} placeholder="Enter feedback..." rows={4} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeDialog({ show: false })}>Cancel</Button>
            <Button onClick={handleGrade} disabled={gradeSubmission.isPending}>{gradeSubmission.isPending ? "Saving..." : "Save Grade"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
