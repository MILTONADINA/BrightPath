/**
 * Teacher Create Assignment Page — Orchestrator
 * Form to create new homework/classwork assignments
 */

import { useCreateAssignmentForm } from "./hooks/useCreateAssignmentForm";
import { CreateAssignmentForm } from "./CreateAssignmentForm";
import { CreateAssignmentSidebar } from "./CreateAssignmentSidebar";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import Box from "@mui/material/Box";
import ArrowLeft from "@mui/icons-material/ArrowBack";

export default function CreateAssignment() {
  const {
    form,
    isEditMode,
    isLoading,
    courses,
    terms,
    selectedCourse,
    existingAssignment,
    uploadedFiles,
    getRootProps,
    getInputProps,
    isDragActive,
    removeUploadedFile,
    handleDeleteExistingFile,
    onSubmit,
    createAssignment,
    updateAssignment,
    navigate,
  } = useCreateAssignmentForm();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Button variant="ghost" onClick={() => { void navigate("/teacher/assignments"); }}>
        <ArrowLeft sx={{ height: 16, width: 16, mr: 1 }} />
        Back to Assignments
      </Button>

      <PageHeader
        title={isEditMode ? "Edit Assignment" : "Create Assignment"}
        description="Create a new homework or classwork assignment for your students"
      />

      <Form {...form}>
        <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 3 }}>
            <CreateAssignmentForm
              form={form}
              courses={courses}
              terms={terms}
              selectedCourse={selectedCourse}
              isEditMode={isEditMode}
              existingAssignment={existingAssignment ?? undefined}
              uploadedFiles={uploadedFiles}
              getRootProps={getRootProps}
              getInputProps={getInputProps}
              isDragActive={isDragActive}
              removeUploadedFile={removeUploadedFile}
              handleDeleteExistingFile={handleDeleteExistingFile}
            />

            <CreateAssignmentSidebar
              form={form}
              isEditMode={isEditMode}
              isSaving={createAssignment.isPending || updateAssignment.isPending}
              onCancel={() => { void navigate("/teacher/assignments"); }}
            />
          </Box>
        </Box>
      </Form>
    </Box>
  );
}
