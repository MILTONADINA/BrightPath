import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTerms, useCreateTerm, useUpdateTerm, useDeleteTerm, useAcademicYears } from "@/hooks/useAcademicData";
import { Term, TermFormData } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { TermFormDialog } from "./TermFormDialog";
import { TermsTable } from "./TermsTable";
import { dbDateLabel } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";

export function TermsTab() {
  const { data: allTerms, isLoading, error: termsError, refetch: refetchTerms } = useTerms();
  const { data: academicYears, error: yearsError, refetch: refetchYears } = useAcademicYears();
  const createMutation = useCreateTerm();
  const updateMutation = useUpdateTerm();
  const deleteMutation = useDeleteTerm();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [formData, setFormData] = useState<TermFormData>({
    academic_year_id: "",
    name: "",
    number: 1,
    start_date: "",
    end_date: "",
    is_current: false,
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingTerm(null);
    setFormData({
      academic_year_id: "",
      name: "",
      number: 1,
      start_date: "",
      end_date: "",
      is_current: false,
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (term: Term) => {
    setEditingTerm(term);
    setFormData({
      academic_year_id: term.academic_year_id,
      name: term.name,
      number: term.number,
      start_date: dbDateLabel(term.start_date) ?? "",
      end_date: dbDateLabel(term.end_date) ?? "",
      is_current: term.is_current ?? false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (formData.start_date && formData.end_date) {
        const startDate = dbDateLabel(formData.start_date);
        const endDate = dbDateLabel(formData.end_date);
        if (!startDate || !endDate || endDate <= startDate) {
          toast.error("End date must be after start date");
          return;
        }
      }
      if (allTerms && formData.academic_year_id) {
        const overlappingTerm = allTerms.find((term) => {
          if (editingTerm && term.id === editingTerm.id) return false;
          if (term.academic_year_id !== formData.academic_year_id) return false;
          const termStart = dbDateLabel(term.start_date);
          const termEnd = dbDateLabel(term.end_date);
          const newStart = dbDateLabel(formData.start_date);
          const newEnd = dbDateLabel(formData.end_date);
          if (!termStart || !termEnd || !newStart || !newEnd) return false;
          return (
            (newStart >= termStart && newStart <= termEnd) ||
            (newEnd >= termStart && newEnd <= termEnd) ||
            (newStart <= termStart && newEnd >= termEnd)
          );
        });
        if (overlappingTerm) {
          toast.error(`This term overlaps with "${overlappingTerm.name}". Please adjust the dates.`);
          return;
        }
      }
      if (editingTerm) {
        // academic_year_id is a create-only field; UpdateTermDto omits it and the
        // backend's global ValidationPipe (forbidNonWhitelisted) 400s if it is sent.
        // Strip it so the edit path matches the DTO's update whitelist.
        const { academic_year_id: _academicYearId, ...updatePayload } = formData;
        await updateMutation.mutateAsync({ id: editingTerm.id, data: updatePayload });
      } else {
        await createMutation.mutateAsync(formData);
      }
      setIsDialogOpen(false);
    } catch {
      // useCreateTerm / useUpdateTerm onError already toasts the failure; keep the dialog open
    }
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  const readError = termsError ?? yearsError;
  if (readError || academicYears === undefined) {
    return (
      <ErrorState
        error={readError}
        title="Terms unavailable"
        message={readError ? undefined : "School scope is unavailable, so terms cannot be loaded."}
        retry={() => void Promise.all([refetchTerms(), refetchYears()])}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <div>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Terms</CardTitle>
            </div>
            <Button onClick={handleCreate} disabled={!academicYears || academicYears.length === 0} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Create
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <TermsTable
            terms={allTerms}
            academicYears={academicYears}
            onEdit={handleEdit}
            onDelete={(a0) => { void handleDelete(a0); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
            onCreate={handleCreate}
          />
        </CardContent>
      </Card>

      <TermFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        editingTerm={!!editingTerm}
        formData={formData}
        setFormData={setFormData}
        onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}
        academicYears={academicYears}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Term"
        description="Are you sure you want to delete this term? This will affect enrollments and assessments. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
        errorReported
      />
    </>
  );
}
