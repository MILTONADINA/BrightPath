import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { query } from "@/lib/supabase-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { Input } from "@/components/ui/input";

interface ClassSection {
  id: string;
  name: string;
}

interface EnrollmentRow {
  student_id: string;
  students: { id: string; profile_id: string } | null;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

interface AttendanceRow {
  student_id: string;
  status: string;
  created_at: string;
}

export function AttendanceReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Fetch class sections
  const classesQuery = useQuery<ClassSection[]>({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const result = await query
        .from("class_sections")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name");

      if (result.error) throw result.error;
      return (result.data || []) as ClassSection[];
    },
    enabled: !!profile?.school_id,
  });
  const classes = classesQuery.data || [];

  // Fetch attendance data
  const attendanceQuery = useQuery({
    queryKey: ["attendance-report", selectedClass, startDate, endDate],
    queryFn: async () => {
      if (!selectedClass || !startDate || !endDate) return null;

      // Get students in the class
      const enrollResult = await query
        .from("student_enrollments")
        .select("student_id, students(id, profile_id)")
        .eq("class_section_id", selectedClass);

      if (enrollResult.error) throw enrollResult.error;

      const enrollments = (enrollResult.data || []) as EnrollmentRow[];
      const studentIds = enrollments.map((e) => e.student_id);

      // Get student profiles separately
      const profileResult = await query
        .from("profiles")
        .select("id, full_name")
        .in(
          "id",
          enrollments
            .map((e) => e.students?.profile_id)
            .filter(Boolean) as string[]
        );

      const profiles = (profileResult.data || []) as ProfileRow[];
      const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));

      // Get attendance records
      const attendanceResult = await query
        .from("attendance_records")
        .select("student_id, status, created_at")
        .in("student_id", studentIds)
        .gte("created_at", startDate)
        .lte("created_at", endDate);

      if (attendanceResult.error) throw attendanceResult.error;

      const attendanceRecords = (attendanceResult.data ||
        []) as AttendanceRow[];

      // Calculate statistics
      const totalStudents = enrollments.length;
      const totalRecords = attendanceRecords.length;
      const presentCount = attendanceRecords.filter(
        (a) => a.status === "present"
      ).length;
      const absentCount = attendanceRecords.filter(
        (a) => a.status === "absent"
      ).length;
      const lateCount = attendanceRecords.filter(
        (a) => a.status === "late"
      ).length;
      const attendanceRate =
        totalRecords > 0 ? (presentCount / totalRecords) * 100 : 0;

      // Calculate per-student statistics
      const studentStats = studentIds.map((id: string) => {
        const studentRecords = attendanceRecords.filter(
          (a) => a.student_id === id
        );
        const enrollment = enrollments.find((e) => e.student_id === id);
        const profileId = enrollment?.students?.profile_id;
        const studentName = profileMap.get(profileId || "") || "N/A";

        return {
          studentId: id,
          studentName: studentName,
          totalDays: studentRecords.length,
          present: studentRecords.filter((r) => r.status === "present").length,
          absent: studentRecords.filter((r) => r.status === "absent").length,
          late: studentRecords.filter((r) => r.status === "late").length,
          rate:
            studentRecords.length > 0
              ? (
                  (studentRecords.filter((r) => r.status === "present").length /
                    studentRecords.length) *
                  100
                ).toFixed(1)
              : "0.0",
        };
      });

      return {
        totalStudents,
        totalRecords,
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: attendanceRate.toFixed(1),
        studentStats,
        profileMap,
      };
    },
    enabled: !!selectedClass && !!startDate && !!endDate,
  });
  const attendanceData = attendanceQuery.data;
  const isLoading = attendanceQuery.isLoading;

  const handleExport = async () => {
    if (!attendanceData || !attendanceData.studentStats) {
      toast.error("No data to export");
      return;
    }

    type StudentStat = {
      studentId: string;
      studentName: string;
      totalDays: number;
      present: number;
      absent: number;
      late: number;
      rate: string;
    };

    const exportData = (attendanceData.studentStats as StudentStat[]).map(
      (stat) => ({
        Student: stat.studentName,
        "Total Days": stat.totalDays,
        Present: stat.present,
        Absent: stat.absent,
        Late: stat.late,
        "Attendance Rate": `${stat.rate}%`,
      })
    );

    try {
      await exportToExcel(
        exportData,
        `attendance_report_${Date.now()}`,
        "Attendance Report"
      );
      toast.success("Attendance report exported successfully");
    } catch (error) {
      toast.error("Failed to export report");
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarTodayIcon className="h-5 w-5" />
            Attendance Reports
          </CardTitle>
          <CardDescription>
            Attendance trends, patterns, and alerts for classes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="class">Class Section</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map((cls: unknown) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="end-date">End Date</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {selectedClass && startDate && endDate && (
            <Button
              onClick={handleExport}
              disabled={isLoading || !attendanceData}
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
              Export Report
            </Button>
          )}
        </CardContent>
      </Card>

      {attendanceData && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Attendance Rate
                </CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {attendanceData.attendanceRate}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Overall class rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Present</CardTitle>
                <HowToRegIcon className="h-4 w-4 text-success" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                {attendanceData.presentCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Days marked present
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Absent</CardTitle>
                <PersonOffIcon className="h-4 w-4 text-destructive" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                {attendanceData.absentCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Days marked absent
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Late Arrivals
                </CardTitle>
                <CalendarTodayIcon className="h-4 w-4 text-warning" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">
                {attendanceData.lateCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Late to class
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
