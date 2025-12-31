import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

  // Form state - using correct schema column names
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

  // Get active timetable
  const { data: activeTimetable } = useQuery({
    queryKey: ["active-timetable", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      const { data } = await supabase
        .from("timetables")
        .select("id, name, academic_year_id")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Get classes
  const { data: classes } = useQuery({
    queryKey: ["classes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("classes")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .order("name");
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get subjects
  const { data: subjects } = useQuery({
    queryKey: ["subjects", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("subjects")
        .select("id, code, name")
        .eq("tenant_id", profile.tenant_id)
        .order("code");
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get staff (teachers)
  const { data: teachers } = useQuery({
    queryKey: ["staff-teachers", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("staff")
        .select("id, user_id, profiles(full_name)")
        .eq("tenant_id", profile.tenant_id);
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get existing timetable entries
  const { data: entries, isLoading } = useQuery({
    queryKey: ["timetable-entries", activeTimetable?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!activeTimetable?.id || !profile?.tenant_id) return [];
      const { data } = await supabase
        .from("timetable_entries")
        .select(`
          id,
          class_id,
          subject_id,
          teacher_id,
          day_of_week,
          period_number,
          start_time,
          end_time,
          room,
          classes(name),
          subjects(code, name),
          staff(id, profiles(full_name))
        `)
        .eq("timetable_id", activeTimetable.id)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("period_number");
      return data || [];
    },
    enabled: !!activeTimetable?.id && !!profile?.tenant_id,
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.tenant_id || !activeTimetable?.id) {
        throw new Error("Missing required data");
      }

      const payload = {
        tenant_id: profile.tenant_id,
        timetable_id: activeTimetable.id,
        class_id: data.class_id,
        subject_id: data.subject_id,
        teacher_id: data.teacher_id || null,
        day_of_week: data.day_of_week,
        period_number: data.period_number,
        start_time: data.start_time,
        end_time: data.end_time,
        room: data.room || null,
      };

      const { error } = await supabase
        .from("timetable_entries")
        .insert(payload);

      if (error) throw error;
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Schedule Creator</h1>
          <p className="text-muted-foreground">
            Create and manage class schedule entries
          </p>
        </div>
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No active timetable found. Please create and activate a timetable first.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Schedule Creator</h1>
          <p className="text-muted-foreground">
            {activeTimetable.name} - Create class schedule entries
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon className="mr-2 h-4 w-4" />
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
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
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
                </div>

                <div className="grid gap-2">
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
                </div>

                <div className="grid gap-2">
                  <Label>Teacher</Label>
                  <Select
                    value={formData.teacher_id}
                    onValueChange={(value) => setFormData({ ...formData, teacher_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select teacher (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers?.map((teacher: { id: string; profiles?: { full_name: string | null } | null }) => (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.profiles?.full_name || "Unknown"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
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
                </div>

                <div className="grid gap-2">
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
                </div>
              </div>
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
      </div>

      {/* Summary Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarTodayIcon className="h-5 w-5" />
              Schedule Overview
            </CardTitle>
            <CardDescription>{activeTimetable.name}</CardDescription>
          </div>
          <Badge variant="secondary" className="text-lg">
            {entries?.length || 0} entries
          </Badge>
        </CardHeader>
      </Card>

      {/* Entries List by Day */}
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-32 w-full" />
        </div>
      ) : !entries || entries.length === 0 ? (
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No schedule entries created yet. Click "Add Entry" to create your first entry.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-4">
          {DAYS_OF_WEEK.map((day) => {
            const dayEntries = entries.filter((e: { day_of_week: string }) =>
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
                  <div className="space-y-2">
                    {dayEntries.map((entry: {
                      id: string;
                      subjects?: { code?: string | null; name?: string | null } | null;
                      classes?: { name?: string | null } | null;
                      staff?: { profiles?: { full_name?: string | null } | null } | null;
                      start_time?: string | null;
                      end_time?: string | null;
                      period_number?: number | null;
                      room?: string | null;
                    }) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <div className="font-medium">
                            {entry.subjects?.code} - {entry.subjects?.name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {entry.classes?.name} • {entry.staff?.profiles?.full_name || "Unassigned"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {entry.room && (
                            <Badge variant="outline" className="text-xs">
                              {entry.room}
                            </Badge>
                          )}
                          <Badge variant="outline">
                            P{entry.period_number}: {entry.start_time?.slice(0, 5)} - {entry.end_time?.slice(0, 5)}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ScheduleCreator;
