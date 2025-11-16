/**
 * Teacher Attendance Page
 * Shows today's classes and allows marking attendance
 * Matches specification: Class selector, date selector, offline-capable
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { useAttendanceSessions } from "@/hooks/useAttendance";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import {
  Calendar,
  CheckCircle,
  Clock,
  UserCheck,
  UserX,
  ArrowRight,
  CalendarDays,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

const TeacherAttendance = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  // Get teacher's timetable
  const { data: teacherTimetable, isLoading: timetableLoading } = useTeacherTimetable(user?.id || "");

  // Get current day of week (0 = Sunday, 1 = Monday, etc.)
  const selectedDateObj = new Date(selectedDate);
  const dayOfWeek = selectedDateObj.getDay() === 0 ? 7 : selectedDateObj.getDay();

  // Filter to selected date's schedule
  type TimetableSlot = {
    day_of_week: number;
    class_section_id: string;
    start_time: string;
    end_time: string;
    class_sections?: { name?: string } | null;
    courses?: { name?: string } | null;
  };
  const daySlots = (teacherTimetable || []).filter((slot: TimetableSlot) => slot.day_of_week === dayOfWeek);

  // Get unique classes from timetable
  const uniqueClasses = Array.from(
    new Map(
      daySlots.map((slot: TimetableSlot) => [
        slot.class_section_id,
        {
          id: slot.class_section_id,
          name: slot.class_sections?.name,
          course: slot.courses?.name,
          time: `${slot.start_time} - ${slot.end_time}`,
        },
      ])
    ).values()
  );

  // Get attendance sessions for selected date
  const { data: attendanceSessions } = useQuery({
    queryKey: ["teacher-attendance-sessions", selectedDate],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      type ClassItem = { id: string; [key: string]: unknown };
      const classIds = uniqueClasses.map((c: ClassItem) => c.id);
      if (classIds.length === 0) return [];

      const { data } = await supabase
        .from("attendance_sessions")
        .select(`
          id,
          class_section_id,
          date,
          session_type,
          class_sections(name)
        `)
        .in("class_section_id", classIds)
        .eq("date", selectedDate);

      return data || [];
    },
    enabled: !!profile?.school_id && uniqueClasses.length > 0,
  });

  const isLoading = timetableLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Mark and review attendance for your classes"
      />

      {/* Date and Class Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Select Date and Class</CardTitle>
          <CardDescription>Choose the date and class to mark attendance</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Date</label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            {uniqueClasses.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Class</label>
                <Select value={selectedClassId || ""} onValueChange={setSelectedClassId}>
                  <SelectTrigger className="min-h-[44px]">
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueClasses.map((classItem: { id: string; name?: string; [key: string]: unknown }) => (
                      <SelectItem key={classItem.id} value={classItem.id}>
                        {classItem.name} - {classItem.course}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          {selectedClassId && (
            <Button
              className="w-full"
              onClick={() => navigate(`/attendance/mark/${selectedClassId}?date=${selectedDate}`)}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Mark Attendance for Selected Class
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Today's Classes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Classes for {format(selectedDateObj, "EEEE, MMMM d, yyyy")}
          </CardTitle>
          <CardDescription>
            {daySlots.length > 0
              ? `${daySlots.length} class${daySlots.length === 1 ? "" : "es"} scheduled`
              : "No classes scheduled for this date"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {daySlots.length > 0 ? (
            <div className="space-y-3">
              {uniqueClasses.map((classItem: { id: string; name?: string; [key: string]: unknown }) => {
                type AttendanceSession = { class_section_id?: string; [key: string]: unknown };
                const session = (attendanceSessions as AttendanceSession[] | undefined)?.find(
                  (s: AttendanceSession) => s.class_section_id === classItem.id
                );
                const isMarked = !!session;

                return (
                  <Card
                    key={classItem.id}
                    className={`cursor-pointer hover:bg-accent/50 transition-colors ${
                      isMarked ? "border-success" : ""
                    }`}
                    onClick={() => navigate(`/attendance/mark/${classItem.id}?date=${selectedDate}`)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{classItem.name}</h3>
                            {isMarked && (
                              <Badge variant="default" className="bg-success">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Marked
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{classItem.course}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            <Clock className="h-3 w-3 inline mr-1" />
                            {classItem.time}
                          </p>
                        </div>
                        <Button
                          variant={isMarked ? "outline" : "default"}
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/attendance/mark/${classItem.id}?date=${selectedDate}`);
                          }}
                        >
                          {isMarked ? "View/Edit" : "Mark Attendance"}
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <CalendarDays className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No classes scheduled for {format(selectedDateObj, "MMMM d, yyyy")}</p>
              <p className="text-sm mt-2">Select a different date or contact your administrator</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      {attendanceSessions && attendanceSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Today's Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-success/10 rounded-lg">
                  <UserCheck className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Sessions Marked</p>
                  <p className="text-2xl font-bold">{attendanceSessions.length}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/10 rounded-lg">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Classes</p>
                  <p className="text-2xl font-bold">{uniqueClasses.length}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default TeacherAttendance;
