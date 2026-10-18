import { useState } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchCurrentTermForExams,
  fetchCoursesForExams,
} from "@/lib/api/exams";
import {
  fetchExamSlots,
  saveExamSlot as saveExamSlotApi,
  deleteExamSlotById,
  type ExamSlot,
} from "@/lib/api/teacher";
import { ExamSlotDialog } from "./ExamSlotDialog";
import { ExamSlotsTable } from "./ExamSlotsTable";
import { ErrorState } from "@/components/shared/ErrorState";

const ExamTimetable = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamSlot | null>(null);

  const [formData, setFormData] = useState({
    course_id: "",
    exam_date: "",
    start_time: "",
    end_time: "",
    venue: "",
    invigilator_id: "",
    term_id: "",
  });

  const { data: currentTerm, error: termError, refetch: refetchTerm } = useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: () => fetchCurrentTermForExams(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const { data: courses, error: coursesError, refetch: refetchCourses } = useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: () => fetchCoursesForExams(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const { data: examSlots, isLoading, error: slotsError, refetch: refetchSlots } = useQuery({
    queryKey: ["exam-timetable", currentTerm?.id, profile?.tenant_id],
    queryFn: () => {
      if (!currentTerm?.id) return [];
      return fetchExamSlots(currentTerm.id);
    },
    enabled: !!currentTerm?.id && !!profile?.tenant_id,
  });

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id || !currentTerm?.id) {
        throw new Error("Missing required data");
      }
      await saveExamSlotApi(
        { ...data, term_id: currentTerm.id },
        editingExam?.id
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
      toast.success(editingExam ? "Exam updated successfully" : "Exam added successfully");
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast.error(`Operation failed: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (examId: string) => {
      await deleteExamSlotById(examId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
      toast.success("Exam deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Deletion failed: ${error.message}`);
    },
  });

  const handleOpenDialog = (exam?: ExamSlot) => {
    if (exam) {
      setEditingExam(exam);
      setFormData({
        course_id: exam.course_id,
        exam_date: exam.exam_date.split("T")[0],
        start_time: exam.start_time,
        end_time: exam.end_time,
        venue: exam.venue || "",
        invigilator_id: exam.invigilator_id || "",
        term_id: exam.term_id,
      });
    } else {
      setEditingExam(null);
      setFormData({
        course_id: "",
        exam_date: "",
        start_time: "",
        end_time: "",
        venue: "",
        invigilator_id: "",
        term_id: currentTerm?.id || "",
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingExam(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  // INV-TRUTH-001: a failed term/course/slot read is not "no active term" or
  // a zero-exam timetable. Keep the outage distinct and retry all dependencies.
  const readError = termError || coursesError || slotsError;
  if (readError) return <ErrorState error={readError} title="Failed to load exam timetable"
    retry={() => void Promise.all([refetchTerm(), refetchCourses(), refetchSlots()])} />;

  if (!currentTerm) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Exam Timetable</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Create and manage exam schedules</Box>
        </Box>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No active term found. Please set a current term to manage exams.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Exam Timetable</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {currentTerm.name} - Create and manage exam schedules
          </Box>
        </Box>
        <ExamSlotDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          editingExam={!!editingExam}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          onOpen={() => handleOpenDialog()}
          onClose={handleCloseDialog}
          courses={courses}
          termName={currentTerm.name}
          isPending={saveMutation.isPending}
        />
      </Box>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Scheduled Exams
            </CardTitle>
            <CardDescription>{currentTerm.name}</CardDescription>
          </div>
          <Badge variant="secondary" sx={{ fontSize: '1.125rem' }}>
            {examSlots?.length || 0}
          </Badge>
        </CardHeader>
      </Card>

      <Card>
        <CardContent sx={{ pt: 3 }}>
          <ExamSlotsTable
            examSlots={examSlots}
            isLoading={isLoading}
            onEdit={(exam) => handleOpenDialog(exam)}
            onDelete={(examId) => deleteMutation.mutate(examId)}
          />
        </CardContent>
      </Card>
    </Box>
  );
};

export default ExamTimetable;
