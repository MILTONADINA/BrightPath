/**
 * Teacher Assessments Page
 * Create and manage assessments for courses
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  useStaffRecord,
  useTeacherClassSubjects,
  useTeacherClassesFromTimetable,
  useCurrentTerm,
} from "@/hooks/useTeacher";
import {
  useAssessmentsForManager,
  useCreateAssessment,
  useDeleteAssessment,
} from "@/hooks/useAssessmentsManager";
import { TeacherAssessmentsStatCards } from "./TeacherAssessmentsStatCards";
import { AssessmentsList, type Assessment } from "./AssessmentsList";
import { CreateAssessmentDialog } from "./CreateAssessmentDialog";

interface Course {
  id: string;
  name: string;
  code: string;
}

interface ClassSection {
  id: string;
  name: string;
}

const TeacherAssessments = () => {
  const { user, profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    assessment_type: "quiz",
    total_marks: 100,
    date: "",
    course_id: "",
    class_id: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: staffRecord } = useStaffRecord(user?.id, profile?.tenant_id);
  const { data: teacherCourses, isLoading: coursesLoading } = useTeacherClassSubjects(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: teacherClasses, isLoading: classesLoading } = useTeacherClassesFromTimetable(
    staffRecord?.id,
    profile?.tenant_id
  );
  const { data: currentTerm } = useCurrentTerm(profile?.tenant_id);
  const { data: assessments, isLoading: assessmentsLoading } = useAssessmentsForManager();

  // Mutations using existing hooks
  const createMutation = useCreateAssessment(resetForm, () => setCreateDialogOpen(false));
  const deleteMutation = useDeleteAssessment();

  function resetForm() {
    setFormData({
      name: "",
      assessment_type: "quiz",
      total_marks: 100,
      // INV-TIME-001: assessments.due_date is DATE, so defaults come from the tenant day.
      date: tenantToday(locale.timezone),
      course_id: "",
      class_id: "",
    });
  }

  const openCreateDialog = () => {
    resetForm();
    setCreateDialogOpen(true);
  };

  const handleCreate = () => {
    if (!formData.name || !formData.course_id || !formData.class_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    // Maps to AssessmentFormData -> CreateAssessmentDto. The teacher form's
    // course/class selections map to the DTO's subject_id / class_section_id
    // (both @IsOptional @IsUUID); `name` (NOT title) satisfies @IsString name.
    createMutation.mutate({
      name: formData.name,
      type: formData.assessment_type,
      max_marks: formData.total_marks,
      weight: 0,
      due_date: formData.date,
      subject_id: formData.course_id,
      class_section_id: formData.class_id,
      term_id: currentTerm?.id || undefined,
    });
  };

  // Filter assessments
  const filteredAssessments = useMemo(() => {
    if (!assessments) return [];

    return (assessments as Assessment[]).filter((assessment) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = (assessment.name || assessment.title || "").toLowerCase().includes(query);
        const courseMatch = (assessment.subjects?.name || assessment.courses?.name || "").toLowerCase().includes(query);
        if (!nameMatch && !courseMatch) return false;
      }

      if (statusFilter !== "all") {
        const status = assessment.is_published ? "published" : "draft";
        if (statusFilter !== status) return false;
      }

      return true;
    });
  }, [assessments, searchQuery, statusFilter]);

  const isLoading = coursesLoading || classesLoading || assessmentsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton sx={{ height: 96 }} />
          <Skeleton sx={{ height: 96 }} />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Assessments"
          description="Create and manage assessments for your courses"
        />
        <Button onClick={openCreateDialog} disabled={configLoading}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Assessment
        </Button>
      </Box>

      <TeacherAssessmentsStatCards
        totalAssessments={assessments?.length || 0}
        draftCount={(assessments as Assessment[] | undefined)?.filter((a) => !a.is_published).length || 0}
        publishedCount={(assessments as Assessment[] | undefined)?.filter((a) => a.is_published).length || 0}
        coursesCount={(teacherCourses as Course[] | undefined)?.length || 0}
      />

      <AssessmentsList
        filteredAssessments={filteredAssessments}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onDelete={(id) => deleteMutation.mutate(id)}
        onCreateClick={openCreateDialog}
      />

      <CreateAssessmentDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        formData={formData}
        onFormDataChange={setFormData}
        onSubmit={() => handleCreate()}
        isPending={createMutation.isPending || configLoading}
        courses={teacherCourses as Course[] | undefined}
        classes={teacherClasses as ClassSection[] | undefined}
      />
    </Box>
  );
};

export default TeacherAssessments;
