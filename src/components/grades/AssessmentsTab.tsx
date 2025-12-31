import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { useCapabilities } from "@/hooks/useCapabilities";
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
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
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
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: terms } = useTerms();
  const { data: assessments, isLoading } = useAssessments(undefined, selectedTerm);
  const deleteMutation = useDeleteAssessment();
  const updateStatusMutation = useUpdateAssessmentStatus();
  const navigate = useNavigate();

  const { canPerformAction } = useCapabilities();
  const canManageAssessments = canPerformAction("manage_assessments");
  const canVerifyAsHOD = canPerformAction("verify_grades_hod");
  const canVerifyAsExam = canPerformAction("verify_grades_exam");
  const canRelease = canPerformAction("release_grades");

  const verifyHODMutation = useVerifyAsHOD();
  const verifyExamMutation = useVerifyAsExamOfficer();
  const releaseMutation = useReleaseGrades();
  const rejectMutation = useRejectAssessment();

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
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
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-4 md:gap-3">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Assessments</CardTitle>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-2 w-full lg:w-auto">
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger className="w-full sm:w-[240px] min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm">
                  <SelectValue placeholder="All Terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-lg sm:text-base md:text-sm py-4 sm:py-3 md:py-2">All Terms</SelectItem>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id} className="text-lg sm:text-base md:text-sm py-4 sm:py-3 md:py-2">
                      {term.name} {term.is_current ? "(Current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FeatureGate action="create_assessments">
                <Button onClick={() => {
                  setEditingAssessment(null);
                  setIsCreateDialogOpen(true);
                }}
                className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
                >
                  <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                  Create Assessment
                </Button>
              </FeatureGate>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-6">
          {isLoading ? (
            <div className="text-center py-12 sm:py-10 md:py-8">
              <p className="text-xl sm:text-lg md:text-base text-muted-foreground">Loading...</p>
            </div>
          ) : !assessments || assessments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-14 md:py-12 text-center">
              <DescriptionIcon className="h-20 w-20 sm:h-16 sm:w-16 md:h-12 md:w-12 text-muted-foreground mb-6 sm:mb-5 md:mb-4" />
              <h3 className="text-2xl sm:text-xl md:text-lg font-semibold mb-3 sm:mb-2">No Assessments</h3>
              <p className="text-base sm:text-sm md:text-sm text-muted-foreground mb-6 sm:mb-5 md:mb-4 max-w-md">
                Create your first assessment to start recording grades
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
                <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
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
                            <VisibilityIcon className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`/grades/assessment/${assessment.id}`)}>
                            <DescriptionIcon className="mr-2 h-4 w-4" />
                            Manage Workflow
                          </DropdownMenuItem>
                          {canManageAssessments && (
                            <>
                              <DropdownMenuItem onClick={() => handleEdit(assessment)}>
                                <EditIcon className="mr-2 h-4 w-4" />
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
                                <CheckCircleIcon className="mr-2 h-4 w-4" />
                                Verify (HOD)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <CancelIcon className="mr-2 h-4 w-4" />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canVerifyAsExam && assessment.status === "verified" && (
                            <>
                              <DropdownMenuItem onClick={() => verifyExamMutation.mutate(assessment.id)}>
                                <CheckCircleIcon className="mr-2 h-4 w-4" />
                                Verify (Exam)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <CancelIcon className="mr-2 h-4 w-4" />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canRelease && assessment.status === "verified" && (
                            <DropdownMenuItem onClick={() => releaseMutation.mutate(assessment.id)}>
                              <CheckCircleIcon className="mr-2 h-4 w-4" />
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
                                <DeleteIcon className="mr-2 h-4 w-4" />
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
        assessment={editingAssessment || undefined}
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

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Assessment"
        description="Are you sure you want to delete this assessment? All grades will be deleted. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
