import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, Download, UserCheck, UserX, TrendingUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { Input } from "@/components/ui/input";

export function AttendanceReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Fetch class sections
  const { data: classes = [] } = useQuery<any[]>({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data, error } = await supabase
        .from("class_sections")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name");
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id
  });

  // Fetch attendance data
  const { data: attendanceData, isLoading } = useQuery({
    queryKey: ["attendance-report", selectedClass, startDate, endDate],
    queryFn: async () => {
      if (!selectedClass || !startDate || !endDate) return null;

      // Get students in the class
      const { data: enrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select(`
          student_id,
          students!inner (
            id,
            profiles!inner (
              full_name
            )
          )
        `)
        .eq("class_section_id", selectedClass);

      if (enrollError) throw enrollError;

      const studentIds = enrollments?.map(e => e.student_id) || [];

      // Get attendance records
      const { data: attendance, error: attendanceError } = await supabase
        .from("attendance_records")
        .select("student_id, status, created_at")
        .in("student_id", studentIds)
        .gte("created_at", startDate)
        .lte("created_at", endDate);

      if (attendanceError) throw attendanceError;

      // Calculate statistics
      const totalStudents = enrollments?.length || 0;
      const totalRecords = attendance?.length || 0;
      const presentCount = attendance?.filter(a => a.status === 'present').length || 0;
      const absentCount = attendance?.filter(a => a.status === 'absent').length || 0;
      const lateCount = attendance?.filter(a => a.status === 'late').length || 0;
      const attendanceRate = totalRecords > 0 ? (presentCount / totalRecords) * 100 : 0;

      // Calculate per-student statistics
      const studentStats = studentIds.map(id => {
        const studentRecords = attendance?.filter(a => a.student_id === id) || [];
        const student = enrollments?.find(e => e.student_id === id);
        return {
          studentId: id,
          studentName: student?.students?.profiles?.full_name || 'N/A',
          totalDays: studentRecords.length,
          present: studentRecords.filter(r => r.status === 'present').length,
          absent: studentRecords.filter(r => r.status === 'absent').length,
          late: studentRecords.filter(r => r.status === 'late').length,
          rate: studentRecords.length > 0 
            ? ((studentRecords.filter(r => r.status === 'present').length / studentRecords.length) * 100).toFixed(1)
            : '0.0'
        };
      });

      return {
        totalStudents,
        totalRecords,
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: attendanceRate.toFixed(1),
        studentStats
      };
    },
    enabled: !!selectedClass && !!startDate && !!endDate
  });

  const handleExport = () => {
    if (!attendanceData || !attendanceData.studentStats) {
      toast.error("No data to export");
      return;
    }

    const exportData = attendanceData.studentStats.map((stat: any) => ({
      Student: stat.studentName,
      'Total Days': stat.totalDays,
      Present: stat.present,
      Absent: stat.absent,
      Late: stat.late,
      'Attendance Rate': `${stat.rate}%`
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance Report");
    XLSX.writeFile(workbook, `attendance_report_${Date.now()}.xlsx`);

    toast.success("Attendance report exported successfully");
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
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
                  {classes?.map((cls) => (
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
            <Button onClick={handleExport} disabled={isLoading || !attendanceData}>
              <Download className="mr-2 h-4 w-4" />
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
                <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{attendanceData.attendanceRate}%</div>
              <p className="text-xs text-muted-foreground mt-1">
                Overall class rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Present</CardTitle>
                <UserCheck className="h-4 w-4 text-success" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{attendanceData.presentCount}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Days marked present
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Absent</CardTitle>
                <UserX className="h-4 w-4 text-destructive" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{attendanceData.absentCount}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Days marked absent
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Late Arrivals</CardTitle>
                <Calendar className="h-4 w-4 text-warning" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">{attendanceData.lateCount}</div>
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
