import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import PersonIcon from "@mui/icons-material/Person";
import { fetchTeachersList } from "@/lib/api/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTeacherTimetable, DAYS_OF_WEEK } from "@/hooks/useTimetable";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";

export function TeacherTimetableTab() {
  const { profile, hasRole } = useAuth();
  const { toast } = useToast();
  const [selectedTeacher, setSelectedTeacher] = useState<string>(profile?.id || "");
  const [teachers, setTeachers] = useState<Array<{ id: string; name: string }>>([]);

  const { data: timetable, isLoading } = useTeacherTimetable(selectedTeacher);

  const isAdmin = hasRole('admin') || hasRole('principal');

  // Fetch all teachers for admin view
  useEffect(() => {
    if (isAdmin) {
      const loadTeachers = async () => {
        const teacherList = (await fetchTeachersList()) ?? [];
        setTeachers(teacherList.map(t => ({
          id: t.id,
          name: t.full_name || 'Unnamed'
        })));
      };
      loadTeachers().catch(() => setTeachers([]));
    }
  }, [isAdmin]);

  // Group slots by day
  const slotsByDay = timetable?.reduce((acc, slot) => {
    if (!acc[slot.day_of_week]) {
      acc[slot.day_of_week] = [];
    }
    acc[slot.day_of_week].push(slot);
    return acc;
  }, {} as Record<string, typeof timetable>);

  // Get unique time slots
  const timeSlots = Array.from(
    new Set(timetable?.map((s) => `${s.start_time}-${s.end_time}`))
  ).sort();

  const handlePrint = () => {
    window.print();
    toast({
      title: "Printing",
      description: "Schedule is being prepared for printing",
    });
  };

  const handleExport = () => {
    // No server-side PDF export exists; the browser print dialog offers
    // "Save as PDF", which honestly delivers what the button promises rather
    // than a fake-success toast that produces no file.
    window.print();
    toast({
      title: "Export as PDF",
      description: 'Choose "Save as PDF" in the print dialog to download',
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Teacher Info */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonIcon sx={{ height: 20, width: 20 }} />
            {isAdmin ? 'Teacher Schedule' : 'My Teaching Schedule'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {isAdmin ? (
              <Box>
                <Label htmlFor="teacher-select">Select Teacher</Label>
                <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
                  <SelectTrigger id="teacher-select">
                    <SelectValue placeholder="Choose a teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            ) : (
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Teacher</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>{profile?.full_name}</Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="outline" onClick={handlePrint}>
                <AccessTimeIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Print Schedule
              </Button>
              {CLIENT_ROW_EXPORT_ADMITTED && (
                <Button variant="outline" onClick={handleExport}>
                  <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Export PDF
                </Button>
              )}
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Teacher Timetable Grid */}
      <Card>
        <CardHeader>
          <CardTitle>Weekly Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading schedule...</div>
          ) : !timetable || timetable.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <CalendarTodayIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary' }}>
                No teaching schedule assigned yet.
              </Box>
            </Box>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontWeight: 500, textAlign: 'left', minWidth: '120px' }}>
                      Time
                    </th>
                    {DAYS_OF_WEEK.map((day) => (
                      <th key={day.value} sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontWeight: 500 }}>
                        {day.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeSlots.map((timeSlot) => {
                    const [start, end] = timeSlot.split("-");
                    return (
                      <tr key={timeSlot}>
                        <td sx={{ border: 1, borderColor: 'divider', p: 1, fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                          {start} - {end}
                        </td>
                        {DAYS_OF_WEEK.map((day) => {
                          const slot = slotsByDay?.[day.value]?.find(
                            (s) => s.start_time === start && s.end_time === end
                          );

                          return (
                            <td key={day.value} sx={{ border: 1, borderColor: 'divider', p: 1 }}>
                              {slot ? (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                  <Box sx={{ fontWeight: 500, fontSize: '0.875rem' }}>
                                    {slot.subjects?.name || "N/A"}
                                  </Box>
                                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {/* Backend includes the relation as `class_sections`
                                        (getTeacherSchedule → include { class_sections }); the
                                        legacy `classes` key is never present. */}
                                    {(slot as { class_sections?: { name?: string } | null }).class_sections?.name}
                                  </Box>
                                  {slot.room && (
                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                      Room: {slot.room}
                                    </Box>
                                  )}
                                </Box>
                              ) : (
                                <Box sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem' }}>
                                  Free
                                </Box>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Weekly Summary */}
      {timetable && timetable.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(3, 1fr)' }, gap: 2 }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Periods</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{timetable.length}</Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Classes</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {new Set(timetable.map((s) => s.class_section_id)).size}
                </Box>
              </Box>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Subjects</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {new Set(timetable.map((s) => s.subject_id)).size}
                </Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
