import { useState } from "react";
import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format } from "date-fns";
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

const ExamTimetable = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamSlot | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    course_id: "",
    exam_date: "",
    start_time: "",
    end_time: "",
    venue: "",
    invigilator_id: "",
    term_id: "",
  });

  // Get current term
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: () => fetchCurrentTermForExams(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Get courses
  const { data: courses } = useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: () => fetchCoursesForExams(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Get exam slots
  const { data: examSlots, isLoading } = useQuery({
    queryKey: ["exam-timetable", currentTerm?.id, profile?.tenant_id],
    queryFn: () => {
      if (!currentTerm?.id) return [];
      return fetchExamSlots(currentTerm.id);
    },
    enabled: !!currentTerm?.id && !!profile?.tenant_id,
  });

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id || !currentTerm?.id) {
        throw new Error("Missing required data");
      }

      await saveExamSlotApi(
        {
          ...data,
          term_id: currentTerm.id,
          invigilator_id: data.invigilator_id || "",
        },
        editingExam?.id
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
      toast.success(editingExam ? "Exam updated successfully" : "Exam added successfully");
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast.error(`Operation failed: ${error.message}`);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (examId: string) => {
      await deleteExamSlotById(examId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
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

  if (!currentTerm) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Exam Timetable</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Create and manage exam schedules
          </Box>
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
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Exam
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>{editingExam ? "Edit Exam" : "Add Exam"}</DialogTitle>
                <DialogDescription>
                  Schedule an exam for {currentTerm.name}
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label htmlFor="course_id">Course *</Label>
                  <Select
                    value={formData.course_id}
                    onValueChange={(value) => setFormData({ ...formData, course_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select course" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses?.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.code} - {course.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label htmlFor="exam_date">Exam Date *</Label>
                  <Input
                    id="exam_date"
                    type="date"
                    value={formData.exam_date}
                    onChange={(e) => setFormData({ ...formData, exam_date: e.target.value })}
                    required
                  />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                  <Box sx={{ display: 'grid', gap: 1 }}>
                    <Label htmlFor="start_time">Start Time *</Label>
                    <Input
                      id="start_time"
                      type="time"
                      value={formData.start_time}
                      onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                      required
                    />
                  </Box>
                  <Box sx={{ display: 'grid', gap: 1 }}>
                    <Label htmlFor="end_time">End Time *</Label>
                    <Input
                      id="end_time"
                      type="time"
                      value={formData.end_time}
                      onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                      required
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label htmlFor="venue">Venue</Label>
                  <Input
                    id="venue"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    placeholder="e.g., Main Hall, Room 101"
                  />
                </Box>
              </Box>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Saving..." : editingExam ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </Box>

      {/* Summary Card */}
      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Scheduled Exams
            </CardTitle>
            <CardDescription>{currentTerm.name}</CardDescription>
          </div>
          <Badge variant="secondary" className="text-lg">
            {examSlots?.length || 0}
          </Badge>
        </CardHeader>
      </Card>

      {/* Exam Table */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
              <Skeleton sx={{ height: 48, width: '100%' }} />
            </Box>
          ) : !examSlots || examSlots.length === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No exams scheduled yet. Click "Add Exam" to create your first exam slot.
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Venue</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {examSlots.map((exam) => {
                  const duration = calculateDuration(exam.start_time, exam.end_time);
                  return (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          <Box sx={{ fontWeight: 500 }}>{exam.courses?.code}</Box>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{exam.courses?.name}</Box>
                        </Box>
                      </TableCell>
                      <TableCell>{format(new Date(exam.exam_date), "EEE, MMM d, yyyy")}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {exam.start_time} - {exam.end_time}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="w-fit" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                          {duration}
                        </Badge>
                      </TableCell>
                      <TableCell>{exam.venue || "—"}</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(exam)}
                          >
                            <EditIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (confirm("Are you sure you want to delete this exam?")) {
                                deleteMutation.mutate(exam.id);
                              }
                            }}
                          >
                            <DeleteIcon className="text-destructive" sx={{ height: 16, width: 16 }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

// Helper function to calculate duration
function calculateDuration(start: string, end: string): string {
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  const startMins = startH * 60 + startM;
  const endMins = endH * 60 + endM;
  const diffMins = endMins - startMins;
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export default ExamTimetable;
