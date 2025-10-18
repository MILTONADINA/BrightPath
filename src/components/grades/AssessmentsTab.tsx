import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, FileText, CheckCircle2, Eye, XCircle } from "lucide-react";
import { ProtectedFeature, usePermission, useAnyPermission } from "@/lib/rbac";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAssessments, useDeleteAssessment, useUpdateAssessmentStatus } from "@/hooks/useGrades";
import { useTerms } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { CreateAssessmentDialog } from "./AssessmentDialog";
import { useNavigate } from "react-router-dom";
import { useVerifyAsHOD, useVerifyAsExamOfficer, useReleaseGrades, useRejectAssessment } from "@/hooks/useGradeVerification";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Assessment } from "@/types/database";

export function AssessmentsTab() {
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; assessmentId: string | null }>({ open: false, assessmentId: null });
  const [rejectReason, setRejectReason] = useState("");

  const { data: terms } = useTerms();
  const { data: assessments, isLoading } = useAssessments(undefined, selectedTerm);
  const deleteMutation = useDeleteAssessment();
  const updateStatusMutation = useUpdateAssessmentStatus();
  const navigate = useNavigate();
  
  const canManageAssessments = usePermission("manage_assessments");
  const canCreateAssessments = usePermission("create_assessments");
  const canVerifyGrades = useAnyPermission(["verify_grades_hod", "verify_grades_exam", "release_grades"]);
  const canVerifyAsHOD = usePermission("verify_grades_hod");
  const canVerifyAsExam = usePermission("verify_grades_exam");
  const canRelease = usePermission("release_grades");

  const verifyHODMutation = useVerifyAsHOD();
  const verifyExamMutation = useVerifyAsExamOfficer();
  const releaseMutation = useReleaseGrades();
  const rejectMutation = useRejectAssessment();

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this assessment? All grades will be deleted.")) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await updateStatusMutation.mutateAsync({ id, status: status as "draft" | "published" | "released" | "submitted" | "verified" });
  };

  const handleEdit = (assessment: Assessment) => {
    setEditingAssessment(assessment);
    setIsCreateDialogOpen(true);
  };

  const handleReject = (assessmentId: string) => {
    setRejectDialog({ open: true, assessmentId });
  };

  const confirmReject = () => {
    if (rejectDialog.assessmentId && rejectReason.trim()) {
      rejectMutation.mutate({ assessmentId: rejectDialog.assessmentId, reason: rejectReason });
      setRejectDialog({ open: false, assessmentId: null });
      setRejectReason("");
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "secondary";
      case "published":
        return "default";
      case "submitted":
        return "default";
      case "verified":
        return "default";
      case "released":
        return "default";
      default:
        return "secondary";
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Assessments</CardTitle>
            </div>
            <div className="flex gap-2">
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All Terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name} {term.is_current ? "(Current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ProtectedFeature permission="create_assessments">
                <Button onClick={() => {
                  setEditingAssessment(null);
                  setIsCreateDialogOpen(true);
                }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Assessment
                </Button>
              </ProtectedFeature>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading...</div>
          ) : !assessments || assessments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Assessments</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first assessment to start recording grades
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Assessment
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Marks</TableHead>
                  <TableHead>Grades</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell className="font-medium">{assessment.name}</TableCell>
                    <TableCell className="capitalize">{assessment.assessment_type}</TableCell>
                    <TableCell>{assessment.class_sections?.name || "N/A"}</TableCell>
                    <TableCell>
                      {assessment.courses?.code || "N/A"}
                    </TableCell>
                    <TableCell>
                      {assessment.date ? format(new Date(assessment.date), "MMM d, yyyy") : "N/A"}
                    </TableCell>
                    <TableCell>{assessment.total_marks}</TableCell>
                    <TableCell>{assessment._count?.grades || 0}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(assessment.status)}>
                        {assessment.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            Actions
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/grades/enter/${assessment.id}`)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`/grades/assessment/${assessment.id}`)}>
                            <FileText className="mr-2 h-4 w-4" />
                            Manage Workflow
                          </DropdownMenuItem>
                          {canManageAssessments && (
                            <>
                              <DropdownMenuItem onClick={() => handleEdit(assessment)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleStatusChange(assessment.id, "published")}>
                                Publish
                              </DropdownMenuItem>
                            </>
                          )}
                          {canVerifyAsHOD && assessment.status === "submitted" && (
                            <>
                              <DropdownMenuItem onClick={() => verifyHODMutation.mutate(assessment.id)}>
                                <CheckCircle2 className="mr-2 h-4 w-4" />
                                Verify (HOD)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <XCircle className="mr-2 h-4 w-4" />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canVerifyAsExam && assessment.status === "verified" && (
                            <>
                              <DropdownMenuItem onClick={() => verifyExamMutation.mutate(assessment.id)}>
                                <CheckCircle2 className="mr-2 h-4 w-4" />
                                Verify (Exam)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <XCircle className="mr-2 h-4 w-4" />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canRelease && assessment.status === "verified" && (
                            <DropdownMenuItem onClick={() => releaseMutation.mutate(assessment.id)}>
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                              Release Grades
                            </DropdownMenuItem>
                          )}
                          {canManageAssessments && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => handleDelete(assessment.id)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateAssessmentDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setEditingAssessment(null);
        }}
        assessment={editingAssessment}
      />

      <AlertDialog open={rejectDialog.open} onOpenChange={(open) => setRejectDialog({ open, assessmentId: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Assessment</AlertDialogTitle>
            <AlertDialogDescription>
              Provide a reason for rejecting this assessment. It will be returned to the teacher for revision.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            placeholder="Enter rejection reason..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="min-h-[100px]"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReject} disabled={!rejectReason.trim()}>
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
