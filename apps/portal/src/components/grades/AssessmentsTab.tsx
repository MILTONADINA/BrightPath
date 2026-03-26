import { useState } from "react";
import Box from "@mui/material/Box";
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
        <CardHeader sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, alignItems: { xs: 'flex-start', lg: 'center' }, justifyContent: 'space-between', gap: { xs: 2.5, sm: 2, md: 1.5 } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Assessments</CardTitle>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 1 }, width: { xs: '100%', lg: 'auto' } }}>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger sx={{ width: { sm: '240px' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
                  <SelectValue placeholder="All Terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" sx={{ fontSize: { md: '0.875rem' }, py: { md: 1 } }}>All Terms</SelectItem>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id} sx={{ fontSize: { md: '0.875rem' }, py: { md: 1 } }}>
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
                sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
                >
                  <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                  Create Assessment
                </Button>
              </FeatureGate>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 5, md: 4 } }}>
              <Box component="p" sx={{ fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' } ,  color: 'text.secondary' }}>Loading...</Box>
            </Box>
          ) : !assessments || assessments.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { xs: 8, sm: 7, md: 6 }, textAlign: 'center' }}>
              <DescriptionIcon sx={{ height: { md: 48 }, width: { md: 48 }, color: 'text.secondary', mb: { md: 2 } }} />
              <Box component="h3" sx={{ fontSize: { xs: '1.5rem', sm: '1.25rem', md: '1.125rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 1 } }}>No Assessments</Box>
              <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, mb: { xs: 3, sm: 2.5, md: 2 }, maxWidth: 'md' ,  color: 'text.secondary' }}>
                Create your first assessment to start recording grades
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
                <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                Create Assessment
              </Button>
            </Box>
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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{assessment.name}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{assessment.assessment_type}</TableCell>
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
                    <TableCell sx={{ textAlign: 'right' }}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            Actions
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/grades/enter/${assessment.id}`)}>
                            <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`/grades/assessment/${assessment.id}`)}>
                            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                            Manage Workflow
                          </DropdownMenuItem>
                          {canManageAssessments && (
                            <>
                              <DropdownMenuItem onClick={() => handleEdit(assessment)}>
                                <EditIcon sx={{ mr: 1, height: 16, width: 16 }} />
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
                                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Verify (HOD)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canVerifyAsExam && assessment.status === "verified" && (
                            <>
                              <DropdownMenuItem onClick={() => verifyExamMutation.mutate(assessment.id)}>
                                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Verify (Exam)
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleReject(assessment.id)}>
                                <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Reject
                              </DropdownMenuItem>
                            </>
                          )}
                          {canRelease && assessment.status === "verified" && (
                            <DropdownMenuItem onClick={() => releaseMutation.mutate(assessment.id)}>
                              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                              Release Grades
                            </DropdownMenuItem>
                          )}
                          {canManageAssessments && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                sx={{ color: 'error.main' }}
                                onClick={() => handleDelete(assessment.id)}
                              >
                                <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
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
            sx={{ minHeight: '100px' }}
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
