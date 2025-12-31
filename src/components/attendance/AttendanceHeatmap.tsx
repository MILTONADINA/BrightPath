import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import {
  ATTENDANCE_STATUS_VALUES,
  AttendanceStatus,
} from "@/lib/constants/attendance";
import { useAttendance, type AttendanceRecord } from "@/hooks/use-attendance";
import { useMemo } from "react";

interface AttendanceHeatmapProps {
  studentId?: string;
  classId?: string;
}

export function AttendanceHeatmap({ studentId, classId }: AttendanceHeatmapProps) {
  // Fetch real attendance data
  const { data: attendanceRecords, isLoading } = useAttendance({
    classId,
  });

  // Generate last 12 weeks of data from real attendance records
  const weeks = 12;
  const daysPerWeek = 5;

  const attendanceData = useMemo(() => {
    if (!attendanceRecords || attendanceRecords.length === 0) {
      // Return empty data if no records
      return [];
    }

    const data: Array<{
      week: number;
      day: number;
      status: AttendanceStatus | "none";
      date: Date;
    }> = [];

    // Create a map of dates to attendance status
    const attendanceMap = new Map<string, AttendanceStatus>();
    
    attendanceRecords.forEach((record: AttendanceRecord) => {
      const recordDate = new Date(record.date);
      const dateKey = recordDate.toISOString().split('T')[0];
      
      // Find entry for the student if studentId is provided
      if (studentId && record.attendance_entries) {
        const entry = record.attendance_entries.find(
          (e) => e.student_id === studentId
        );
        if (entry) {
          attendanceMap.set(dateKey, entry.status as AttendanceStatus);
        }
      } else if (!studentId) {
        // If no studentId, use overall class attendance (count present vs absent)
        // For simplicity, mark as present if any student was present
        const hasPresent = record.attendance_entries?.some(
          (e) => e.status === 'present'
        );
        attendanceMap.set(dateKey, hasPresent ? 'present' : 'absent');
      }
    });

    // Generate grid data for last 12 weeks
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (weeks * 7));

    for (let week = 0; week < weeks; week++) {
      for (let day = 0; day < daysPerWeek; day++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + (week * 7) + day);
        
        // Skip weekends (Saturday = 6, Sunday = 0)
        if (date.getDay() === 0 || date.getDay() === 6) continue;
        
        const dateKey = date.toISOString().split('T')[0];
        const status = attendanceMap.get(dateKey) || "none";

        data.push({
          week,
          day,
          status: status as AttendanceStatus | "none",
          date,
        });
      }
    }

    return data;
  }, [attendanceRecords, studentId]);

  const getColorClass = (status: string) => {
    switch (status) {
      case ATTENDANCE_STATUS_VALUES.PRESENT:
        return "bg-success hover:bg-success/80";
      case ATTENDANCE_STATUS_VALUES.ABSENT:
        return "bg-destructive hover:bg-destructive/80";
      case ATTENDANCE_STATUS_VALUES.LATE:
        return "bg-warning hover:bg-warning/80";
      case "none":
        return "bg-muted hover:bg-muted/80";
      default:
        return "bg-secondary hover:bg-secondary/80";
    }
  };

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarTodayIcon className="h-5 w-5" />
          Attendance Heatmap
        </CardTitle>
        <CardDescription>
          Visual representation of attendance patterns over time
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <CircularProgress className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Legend */}
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 bg-green-500 rounded" />
                <span>Present</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 bg-yellow-500 rounded" />
                <span>Late</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 bg-red-500 rounded" />
                <span>Absent</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 bg-gray-200 dark:bg-gray-700 rounded" />
                <span>No Data</span>
              </div>
            </div>

            {/* Heatmap Grid */}
            <div className="overflow-x-auto">
            <div className="inline-block min-w-full">
              <div className="flex gap-1">
                {/* Day labels */}
                <div className="flex flex-col gap-1 mr-2">
                  <div className="h-4" /> {/* Spacer for week labels */}
                  {days.map((day) => (
                    <div
                      key={day}
                      className="h-4 text-xs text-muted-foreground flex items-center"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Weeks */}
                {Array.from({ length: weeks }).map((_, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-1">
                    {/* Week number */}
                    <div className="h-4 text-xs text-muted-foreground text-center">
                      W{weeks - weekIndex}
                    </div>
                    {/* Days */}
                    {Array.from({ length: daysPerWeek }).map((_, dayIndex) => {
                      const dataPoint = attendanceData.find(
                        (d) => d.week === weekIndex && d.day === dayIndex
                      );
                      return (
                        <div
                          key={`week-${weekIndex}-day-${dayIndex}`}
                          className={cn(
                            "h-4 w-4 rounded-sm cursor-pointer transition-all",
                            getColorClass(dataPoint?.status || "none")
                          )}
                          title={
                            dataPoint
                              ? `${dataPoint.date.toLocaleDateString()}: ${
                                  dataPoint.status
                                }`
                              : "No data"
                          }
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {attendanceData.length === 0 && !isLoading && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No attendance data available for the selected period.
            </p>
          )}
        </div>
        )}
      </CardContent>
    </Card>
  );
}
