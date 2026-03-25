import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchActiveTimetableInfo,
  fetchScheduleClasses,
  fetchScheduleSubjects,
  fetchScheduleTeachers,
  fetchScheduleCreatorEntries,
  createScheduleEntry,
  type ScheduleCreatorEntry,
} from "@/lib/api/scheduling";

const DAYS_OF_WEEK = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
];

const TIME_SLOTS = [
  { start: "08:00", end: "09:00", period: 1 },
  { start: "09:00", end: "10:00", period: 2 },
  { start: "10:00", end: "11:00", period: 3 },
  { start: "11:00", end: "12:00", period: 4 },
  { start: "13:00", end: "14:00", period: 5 },
  { start: "14:00", end: "15:00", period: 6 },
  { start: "15:00", end: "16:00", period: 7 },
];

const ScheduleCreator = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    class_id: "",
    subject_id: "",
    teacher_id: "",
    day_of_week: "",
    start_time: "",
    end_time: "",
    period_number: 1,
    room: "",
  });

  const { data: activeTimetable } = useQuery({
    queryKey: ["active-timetable"],
    queryFn: () => fetchActiveTimetableInfo(),
  });

  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: () => fetchScheduleClasses(),
  });

  const { data: subjects } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => fetchScheduleSubjects(),
  });

  const { data: teachers } = useQuery({
    queryKey: ["staff-teachers"],
    queryFn: () => fetchScheduleTeachers(),
  });

  const { data: entries, isLoading } = useQuery({
    queryKey: ["timetable-entries", activeTimetable?.id],
    queryFn: () => fetchScheduleCreatorEntries(activeTimetable!.id),
    enabled: !!activeTimetable?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!activeTimetable?.id) {
        throw new Error("Missing active timetable");
      }

      return createScheduleEntry({
        timetable_id: activeTimetable.id,
        class_id: data.class_id,
        subject_id: data.subject_id,
        teacher_id: data.teacher_id || null,
        day_of_week: data.day_of_week,
        period_number: data.period_number,
        start_time: data.start_time,
        end_time: data.end_time,
        room: data.room || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] });
      toast.success("Schedule entry created successfully");
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });

  const resetForm = () => {
    setFormData({
      class_id: "",
      subject_id: "",
      teacher_id: "",
      day_of_week: "",
      start_time: "",
      end_time: "",
      period_number: 1,
      room: "",
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  if (!activeTimetable) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schedule Creator</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Create and manage class schedule entries
          </Box>
        </Box>
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No active timetable found. Please create and activate a timetable first.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schedule Creator</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {activeTimetable.name} - Create class schedule entries
          </Box>
        </Box>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Entry
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle>Create Schedule Entry</DialogTitle>
                <DialogDescription>
                  Add a new timetable entry for {activeTimetable.name}
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Class *</Label>
                  <Select
                    value={formData.class_id}
                    onValueChange={(value) => setFormData({ ...formData, class_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes?.map((cls) => (
                        <SelectItem key={cls.id} value={cls.id}>
                          {cls.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Subject *</Label>
                  <Select
                    value={formData.subject_id}
                    onValueChange={(value) => setFormData({ ...formData, subject_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects?.map((subject) => (
                        <SelectItem key={subject.id} value={subject.id}>
                          {subject.code} - {subject.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Teacher</Label>
                  <Select
                    value={formData.teacher_id}
                    onValueChange={(value) => setFormData({ ...formData, teacher_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select teacher (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers?.map((teacher) => (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.profiles?.full_name || "Unknown"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Day *</Label>
                  <Select
                    value={formData.day_of_week}
                    onValueChange={(value) => setFormData({ ...formData, day_of_week: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAYS_OF_WEEK.map((day) => (
                        <SelectItem key={day.value} value={day.value}>
                          {day.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Time Slot *</Label>
                  <Select
                    value={`${formData.start_time}-${formData.end_time}-${formData.period_number}`}
                    onValueChange={(value) => {
                      const [start, end, period] = value.split("-");
                      setFormData({
                        ...formData,
                        start_time: start,
                        end_time: end,
                        period_number: parseInt(period) || 1
                      });
                    }}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.map((slot) => (
                        <SelectItem key={`${slot.start}-${slot.end}`} value={`${slot.start}-${slot.end}-${slot.period}`}>
                          Period {slot.period}: {slot.start} - {slot.end}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>
              </Box>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Creating..." : "Create Entry"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </Box>

      {/* Summary Card */}
      <Card>
        <CardHeader className="space-y-0" sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <Box>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Schedule Overview
            </CardTitle>
            <CardDescription>{activeTimetable.name}</CardDescription>
          </Box>
          <Badge variant="secondary" className="text-lg">
            {entries?.length || 0} entries
          </Badge>
        </CardHeader>
      </Card>

      {/* Entries List by Day */}
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Skeleton sx={{ height: 128, width: '100%' }} />
        </Box>
      ) : !entries || entries.length === 0 ? (
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No schedule entries created yet. Click "Add Entry" to create your first entry.
          </AlertDescription>
        </Alert>
      ) : (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {DAYS_OF_WEEK.map((day) => {
            const dayEntries = entries.filter((e: ScheduleCreatorEntry) =>
              e.day_of_week?.toLowerCase() === day.value.toLowerCase()
            );
            if (dayEntries.length === 0) return null;

            return (
              <Card key={day.value}>
                <CardHeader>
                  <CardTitle>{day.label}</CardTitle>
                  <CardDescription>{dayEntries.length} entries</CardDescription>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {dayEntries.map((entry: ScheduleCreatorEntry) => (
                      <Box
                        key={entry.id}
                        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                      >
                        <Box>
                          <Box sx={{ fontWeight: 500 }}>
                            {entry.subjects?.code} - {entry.subjects?.name}
                          </Box>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {entry.classes?.name} • {entry.staff?.profiles?.full_name || "Unassigned"}
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {entry.room && (
                            <Badge variant="outline" className="text-xs">
                              {entry.room}
                            </Badge>
                          )}
                          <Badge variant="outline">
                            P{entry.period_number}: {entry.start_time?.slice(0, 5)} - {entry.end_time?.slice(0, 5)}
                          </Badge>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </CardContent>
              </Card>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

export default ScheduleCreator;
