import { useState } from "react";
import Box from "@mui/material/Box";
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
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { Input } from "@/components/ui/input";
import { ReportDatasetState } from "./ReportDatasetState";

interface ClassSection {
  id: string;
  name: string;
}

export function AttendanceReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Fetch class sections via backendApi
  const classesQuery = useQuery<ClassSection[]>({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data } = await backendApi.get("/exams/completeness/class-sections", {
        params: { school_id: profile.school_id },
      });
      return (data || []) as ClassSection[];
    },
    enabled: !!profile?.school_id,
  });
  const classes = classesQuery.data || [];

  // Fetch attendance data via Edge Function
  const attendanceQuery = useQuery({
    queryKey: ["attendance-report", selectedClass, startDate, endDate],
    queryFn: async () => {
      if (!selectedClass || !startDate || !endDate) return null;

      const { data: result, error: fnError } = await supabase.functions.invoke(
        "get-attendance-report",
        {
          body: {
            class_section_id: selectedClass,
            start_date: startDate,
            end_date: endDate,
            school_id: profile?.school_id,
          },
        }
      );

      if (fnError) throw fnError;
      return result?.data || result;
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
    } catch {
      toast.error("Failed to export report");
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
            Attendance Reports
          </CardTitle>
          <CardDescription>
            Attendance trends, patterns, and alerts for classes
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class">Class Section</Label>
              <Select
                value={selectedClass}
                onValueChange={setSelectedClass}
                disabled={classesQuery.isLoading || Boolean(classesQuery.error) || classes.length === 0}
              >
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="end-date">End Date</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Box>
          </Box>

          <ReportDatasetState
            isLoading={classesQuery.isLoading}
            error={classesQuery.error}
            isEmpty={classesQuery.isSuccess && classes.length === 0}
            loadingLabel="Loading class sections…"
            errorTitle="Class sections unavailable"
            errorMessage="Classes could not be loaded for the attendance report."
            emptyMessage="No class sections are available for attendance reports."
            onRetry={() => { void classesQuery.refetch(); }}
          />

          {selectedClass && startDate && endDate && (
            <>
              <ReportDatasetState
                isLoading={attendanceQuery.isLoading}
                error={attendanceQuery.error}
                isEmpty={attendanceQuery.isSuccess && !attendanceData}
                loadingLabel="Loading attendance report…"
                errorTitle="Attendance report unavailable"
                errorMessage="Attendance data could not be loaded. Retry before exporting."
                emptyMessage="No attendance data matches the selected class and dates."
                onRetry={() => { void attendanceQuery.refetch(); }}
              />
              <Button
                onClick={handleExport}
                disabled={isLoading || Boolean(attendanceQuery.error) || !attendanceData}
                title={attendanceQuery.error ? "Attendance report unavailable; retry before exporting" : undefined}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export Report
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {attendanceData && !attendanceQuery.error && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Attendance Rate
                </CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {attendanceData.attendanceRate}%
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Overall class rate
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
                <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                {attendanceData.presentCount}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Days marked present
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
                <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                {attendanceData.absentCount}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Days marked absent
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Late Arrivals
                </CardTitle>
                <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                {attendanceData.lateCount}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Late to class
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
}
