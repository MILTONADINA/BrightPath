import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

interface ExamSlot {
  id: string;
  course_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  venue: string | null;
  invigilator_id: string | null;
  term_id: string;
  tenant_id: string;
  created_at: string;
  courses?: {
    code: string;
    name: string;
  };
  terms?: {
    name: string;
  };
  profiles?: {
    full_name: string;
  };
}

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
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      const { data } = await supabase
        .from("terms")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Get courses
  const { data: courses } = useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("courses")
        .select("id, code, name")
        .eq("tenant_id", profile.tenant_id)
        .order("code");
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get exam slots
  const { data: examSlots, isLoading } = useQuery({
    queryKey: ["exam-timetable", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!currentTerm?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("exam_timetable")
        .select(`
          *,
          courses(code, name),
          terms(name),
          profiles(full_name)
        `)
        .eq("term_id", currentTerm.id)
        .eq("tenant_id", profile.tenant_id)
        .order("exam_date")
        .order("start_time");

      if (error) throw error;
      return (data || []) as ExamSlot[];
    },
    enabled: !!currentTerm?.id && !!profile?.tenant_id,
  });

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id || !currentTerm?.id) {
        throw new Error("Missing required data");
      }

      const payload = {
        ...data,
        term_id: currentTerm.id,
        tenant_id: profile.tenant_id,
        invigilator_id: data.invigilator_id || null,
      };

      if (editingExam) {
        const { error } = await supabase
          .from("exam_timetable")
          .update(payload)
          .eq("id", editingExam.id)
          .eq("tenant_id", profile.tenant_id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("exam_timetable")
          .insert(payload);
        if (error) throw error;
      }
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
      if (!profile?.tenant_id) throw new Error("Missing tenant ID");
      
      const { error } = await supabase
        .from("exam_timetable")
        .delete()
        .eq("id", examId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Exam Timetable</h1>
          <p className="text-muted-foreground">
            Create and manage exam schedules
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No active term found. Please set a current term to manage exams.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Exam Timetable</h1>
          <p className="text-muted-foreground">
            {currentTerm.name} - Create and manage exam schedules
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <AddIcon className="mr-2 h-4 w-4" />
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
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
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
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="exam_date">Exam Date *</Label>
                  <Input
                    id="exam_date"
                    type="date"
                    value={formData.exam_date}
                    onChange={(e) => setFormData({ ...formData, exam_date: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="start_time">Start Time *</Label>
                    <Input
                      id="start_time"
                      type="time"
                      value={formData.start_time}
                      onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="end_time">End Time *</Label>
                    <Input
                      id="end_time"
                      type="time"
                      value={formData.end_time}
                      onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="venue">Venue</Label>
                  <Input
                    id="venue"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    placeholder="e.g., Main Hall, Room 101"
                  />
                </div>
              </div>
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
      </div>

      {/* Summary Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarTodayIcon className="h-5 w-5" />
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
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !examSlots || examSlots.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {examSlots.map((exam) => {
                  const duration = calculateDuration(exam.start_time, exam.end_time);
                  return (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium">{exam.courses?.code}</div>
                          <div className="text-sm text-muted-foreground">{exam.courses?.name}</div>
                        </div>
                      </TableCell>
                      <TableCell>{format(new Date(exam.exam_date), "EEE, MMM d, yyyy")}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {exam.start_time} - {exam.end_time}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="flex items-center gap-1 w-fit">
                          <AccessTimeIcon className="h-3 w-3" />
                          {duration}
                        </Badge>
                      </TableCell>
                      <TableCell>{exam.venue || "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(exam)}
                          >
                            <EditIcon className="h-4 w-4" />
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
                            <DeleteIcon className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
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
