import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import PersonIcon from "@mui/icons-material/Person";
import { supabase } from "@/integrations/supabase/client";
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
import { useToast } from "@/hooks/use-toast";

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
      const fetchTeachers = async () => {
        // First get teacher user IDs from user_roles
        const { data: teacherRoles } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'teacher');

        if (teacherRoles && teacherRoles.length > 0) {
          const teacherIds = teacherRoles.map(r => r.user_id);

          // Then fetch their profiles
          const { data: profileData } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', teacherIds)
            .order('full_name');

          if (profileData) {
            setTeachers(profileData.map(t => ({
              id: t.id,
              name: t.full_name || 'Unnamed'
            })));
          }
        }
      };
      fetchTeachers();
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
    toast({
      title: "Exporting",
      description: "Schedule will be downloaded as PDF",
    });
  };

  return (
    <div className="space-y-6">
      {/* Teacher Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PersonIcon className="h-5 w-5" />
            {isAdmin ? 'Teacher Schedule' : 'My Teaching Schedule'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {isAdmin ? (
              <div>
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
              </div>
            ) : (
              <div>
                <p className="text-sm text-muted-foreground">Teacher</p>
                <p className="font-medium">{profile?.full_name}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handlePrint}>
                <AccessTimeIcon className="mr-2 h-4 w-4" />
                Print Schedule
              </Button>
              <Button variant="outline" onClick={handleExport}>
                <DownloadIcon className="mr-2 h-4 w-4" />
                Export PDF
              </Button>
            </div>
          </div>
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
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <CalendarTodayIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                No teaching schedule assigned yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border p-2 bg-muted font-medium text-left min-w-[120px]">
                      Time
                    </th>
                    {DAYS_OF_WEEK.map((day) => (
                      <th key={day.value} className="border p-2 bg-muted font-medium">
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
                        <td className="border p-2 text-sm text-muted-foreground font-medium">
                          {start} - {end}
                        </td>
                        {DAYS_OF_WEEK.map((day) => {
                          const slot = slotsByDay?.[day.value]?.find(
                            (s) => s.start_time === start && s.end_time === end
                          );

                          return (
                            <td key={day.value} className="border p-2">
                              {slot ? (
                                <div className="space-y-1">
                                  <div className="font-medium text-sm">
                                    {slot.subjects?.name || "N/A"}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {slot.classes?.name}
                                  </div>
                                  {slot.room && (
                                    <div className="text-xs text-muted-foreground">
                                      Room: {slot.room}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="text-center text-muted-foreground text-sm">
                                  Free
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Periods</p>
                <p className="text-2xl font-bold">{timetable.length}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Classes</p>
                <p className="text-2xl font-bold">
                  {new Set(timetable.map((s) => s.class_id)).size}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Subjects</p>
                <p className="text-2xl font-bold">
                  {new Set(timetable.map((s) => s.subject_id)).size}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
