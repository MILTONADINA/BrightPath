import { useState } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ErrorState } from "@/components/shared/ErrorState";
import { ScheduleEntryDialog, DAYS_OF_WEEK, type ScheduleFormData } from "./ScheduleEntryDialog";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchActiveTimetableInfo,
  fetchScheduleCreatorEntries,
  createScheduleEntry,
  type ScheduleCreatorEntry,
} from "@/lib/api/scheduling";
import {
  fetchTimetableOptionClasses,
  fetchTimetableOptionSubjects,
  fetchTimetableOptionTeachers,
} from "@/lib/api/scheduling/schedule-options";

// start_time/end_time are @db.Time values Prisma serializes as full ISO
// datetimes (e.g. "1970-01-01T08:00:00.000Z"); extract the wall-clock HH:mm
// without going through Date() to avoid a timezone shift. Mirrors
// ClassTimetable's fmtTime(). Plain "HH:MM" values pass through unchanged.
function fmtTime(t?: string | null): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

const ScheduleCreator = () => {
  useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const [formData, setFormData] = useState<ScheduleFormData>({
    class_id: "",
    subject_id: "",
    teacher_id: "",
    day_of_week: "",
    start_time: "",
    end_time: "",
    period_number: 1,
    room: "",
  });

  const activeTimetableQuery = useQuery({
    queryKey: ["active-timetable"],
    queryFn: () => fetchActiveTimetableInfo(),
  });
  const activeTimetable = activeTimetableQuery.data;

  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: () => fetchTimetableOptionClasses(),
    enabled: Boolean(activeTimetable?.id),
  });

  const subjectsQuery = useQuery({
    queryKey: ["subjects"],
    queryFn: () => fetchTimetableOptionSubjects(),
    enabled: Boolean(activeTimetable?.id),
  });

  const teachersQuery = useQuery({
    queryKey: ["staff-teachers"],
    queryFn: () => fetchTimetableOptionTeachers(),
    enabled: Boolean(activeTimetable?.id),
  });

  const entriesQuery = useQuery({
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
      toast.success("Schedule entry created successfully");
      setIsDialogOpen(false);
      resetForm();
      return queryClient.invalidateQueries({ queryKey: ["timetable-entries"] });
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

  const header = (
    <Box>
      <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schedule Creator</Box>
      <Box component="p" sx={{ color: 'text.secondary' }}>Create and manage class schedule entries</Box>
    </Box>
  );

  if (activeTimetableQuery.isLoading) {
    return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{header}<Skeleton sx={{ height: 128, width: '100%' }} /></Box>;
  }

  if (activeTimetableQuery.isError) {
    return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{header}<ErrorState error={activeTimetableQuery.error} title="Unable to load the active timetable" retry={() => void activeTimetableQuery.refetch()} /></Box>;
  }

  if (!activeTimetable) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {header}
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No active timetable found. Please create and activate a timetable first.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  const dependencies = [
    { query: classesQuery, label: 'class options' },
    { query: subjectsQuery, label: 'subject options' },
    { query: teachersQuery, label: 'teacher options' },
    { query: entriesQuery, label: 'schedule entries' },
  ];
  if (dependencies.some(({ query }) => query.isLoading)) {
    return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{header}<Skeleton sx={{ height: 128, width: '100%' }} /></Box>;
  }
  const failedDependency = dependencies.find(({ query }) => query.isError);
  if (failedDependency) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {header}
        <ErrorState
          error={failedDependency.query.error}
          title="Unable to load scheduling data"
          message={`Could not load ${failedDependency.label}.`}
          retry={() => void failedDependency.query.refetch()}
        />
      </Box>
    );
  }

  const classes = classesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const teachers = teachersQuery.data ?? [];
  const entries = entriesQuery.data ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Schedule Creator</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {activeTimetable.name} - Create class schedule entries
          </Box>
        </Box>
        <ScheduleEntryDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          formData={formData}
          setFormData={setFormData}
          timetableName={activeTimetable.name}
          classes={classes}
          subjects={subjects}
          teachers={teachers}
          onSubmit={handleSubmit}
          isPending={createMutation.isPending}
        />
      </Box>

      {/* Summary Card */}
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <Box>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
              Schedule Overview
            </CardTitle>
            <CardDescription>{activeTimetable.name}</CardDescription>
          </Box>
          <Badge variant="secondary">
            {entries?.length || 0} entries
          </Badge>
        </CardHeader>
      </Card>

      {/* Entries List by Day */}
      {entries.length === 0 ? (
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
                            {entry.class_sections?.name} • {entry.staff?.profiles?.full_name || "Unassigned"}
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {entry.room && (
                            <Badge variant="outline">
                              {entry.room}
                            </Badge>
                          )}
                          <Badge variant="outline">
                            P{entry.period_number}: {fmtTime(entry.start_time)} - {fmtTime(entry.end_time)}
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
