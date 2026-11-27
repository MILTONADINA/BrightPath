import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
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
import { AssessmentActionMenu } from "./AssessmentActionMenu";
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
import { CreateAssessmentDialog } from "./AssessmentDialog";
import { useNavigate } from "react-router-dom";
import { useVerifyAsHOD, useVerifyAsExamOfficer, useReleaseGrades, useRejectAssessment } from "@/hooks/useGradeVerification";
import type { Assessment } from "@/lib/api/grades";
import { RejectAssessmentDialog } from "./RejectAssessmentDialog";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";
import { gradeEntryPath, gradeEntryUnavailableReason } from "./assessmentView";

export function AssessmentsTab() {
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; assessmentId: string | null }>({ open: false, assessmentId: null });
  const [rejectReason, setRejectReason] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: terms } = useTerms();
  const { data: assessments, isLoading, error, refetch } = useAssessments(
    selectedTerm && selectedTerm !== "all" ? selectedTerm : undefined,
  );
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
    try {
      await updateStatusMutation.mutateAsync({ id, status: status as "draft" | "published" | "released" | "submitted" | "verified" });
    } catch {
      // useUpdateAssessmentStatus onError already toasts the failure
    }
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
          ) : error ? (
            <ErrorState
              error={error}
              title="Assessments unavailable"
              retry={() => void refetch()}
            />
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
                    <TableCell sx={{ textTransform: 'capitalize' }}>{assessment.type}</TableCell>
                    <TableCell>{assessment.classes?.name || "N/A"}</TableCell>
                    <TableCell>
                      {assessment.subjects?.code || "N/A"}
                    </TableCell>
                    <TableCell>
                      {assessment.due_date ? formatDbDate(assessment.due_date, "MMM d, yyyy") : "N/A"}
                    </TableCell>
                    <TableCell>{assessment.max_marks}</TableCell>
                    <TableCell>{assessment._count?.grades || 0}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(assessment.status)}>
                        {assessment.status}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <AssessmentActionMenu
                        assessment={assessment}
                        canManageAssessments={canManageAssessments}
                        canVerifyAsHOD={canVerifyAsHOD}
                        canVerifyAsExam={canVerifyAsExam}
                        canRelease={canRelease}
                        onViewDetails={() => {
                          const path = gradeEntryPath(assessment);
                          if (path) void navigate(path); // navigate result is handled by the router
                        }}
                        gradeEntryDisabledReason={gradeEntryUnavailableReason(assessment)}
                        onManageWorkflow={(id) => { void navigate(`/grades/assessment/${id}`); /* navigate result is handled by the router */ }}
                        onEdit={handleEdit}
                        onPublish={(id) => { void handleStatusChange(id, "published"); /* handleStatusChange catches its own errors */ }}
                        onVerifyHOD={(id) => verifyHODMutation.mutate(id)}
                        onVerifyExam={(id) => verifyExamMutation.mutate(id)}
                        onRelease={(id) => releaseMutation.mutate(id)}
                        onReject={handleReject}
                        onDelete={(a0) => { void handleDelete(a0); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                      />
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

      <RejectAssessmentDialog
        open={rejectDialog.open}
        assessmentId={rejectDialog.assessmentId}
        rejectReason={rejectReason}
        onRejectReasonChange={setRejectReason}
        onOpenChange={(open) => setRejectDialog({ open, assessmentId: null })}
        onConfirm={confirmReject}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Assessment"
        description="Are you sure you want to delete this assessment? All grades will be deleted. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
        errorReported
      />
    </>
  );
}
