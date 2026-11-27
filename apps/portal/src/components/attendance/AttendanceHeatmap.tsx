import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_VALUES,
  AttendanceStatus,
} from "@/lib/constants/attendance";
import { useAttendance, type AttendanceRecord } from "@/hooks/useAttendance";
import { useMemo } from "react";
import { dbDateLabel, localDateLabel } from "@/lib/db-calendar-date";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantTodayAsLocalDate } from "@/lib/date/calendar-day-value";
import { heatmapStatusSx, heatmapSwatchSx } from "./attendanceHeatmapStyles";
import { ErrorState } from "@/components/shared/ErrorState";

// Class-wide day summary: the first status here that any entry has wins.
// Absent outranks Excused: excused is not attending, so a day where everyone
// else is absent must not read as excused.
const CLASS_DAY_PRECEDENCE: AttendanceStatus[] = [
  ATTENDANCE_STATUS_VALUES.PRESENT,
  ATTENDANCE_STATUS_VALUES.HALF_DAY,
  ATTENDANCE_STATUS_VALUES.LATE,
  ATTENDANCE_STATUS_VALUES.ABSENT,
  ATTENDANCE_STATUS_VALUES.EXCUSED,
];

// Human label for the tooltip/aria text; unknown statuses stay verbatim.
const statusLabel = (status: string) =>
  status === "none"
    ? "No data"
    : (ATTENDANCE_STATUSES.find((s) => s.value === status)?.label ?? status);

interface AttendanceHeatmapProps {
  studentId?: string;
  classId?: string;
}

export function AttendanceHeatmap({ studentId, classId }: AttendanceHeatmapProps) {
  const { locale } = useTenantConfig();
  // Fetch real attendance data.
  //
  // Same defect as TeacherAttendance had: useAttendance returns
  // { attendanceRecords, pagination, isLoading, … } and has no `data` key, so
  // `data: attendanceRecords` was permanently undefined and this heatmap
  // returned [] on every render — twelve weeks of "no attendance recorded" for
  // a class whose register had been marked every day.
  //
  // The grid shows 12 weeks, but /attendance/records defaults to 25 per page, so
  // an unbounded query silently dropped older days. Ask for exactly the grid's
  // window at the backend's page cap (100).
  const weeks = 12;
  const daysPerWeek = 5;
  const { gridStart, gridEnd } = useMemo(() => {
    const today = tenantTodayAsLocalDate(locale.timezone);
    const start = new Date(today);
    // Align to Monday so every column holds Mon-Fri (see grid generation below).
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (weeks - 1) * 7);
    return { gridStart: start, gridEnd: today };
  }, [locale.timezone]);
  const { attendanceRecords, isLoading, error, refetch } = useAttendance({
    classId,
    startDate: localDateLabel(gridStart) ?? undefined,
    endDate: localDateLabel(gridEnd) ?? undefined,
    limit: 100,
  });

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
      const dateKey = dbDateLabel(record.date);
      if (!dateKey) return;
      
      // Find entry for the student if studentId is provided
      if (studentId && record.attendance_entries) {
        const entry = record.attendance_entries.find(
          (e) => e.student_id === studentId
        );
        if (entry) {
          attendanceMap.set(dateKey, entry.status as AttendanceStatus);
        }
      } else if (!studentId) {
        // No studentId: summarise the class day by the best attending status
        // present in the entries; only a day with none attending is absent.
        const statuses = new Set<string>(
          (record.attendance_entries ?? []).map((e) => e.status)
        );
        const dayStatus =
          CLASS_DAY_PRECEDENCE.find((s) => statuses.has(s)) ??
          ATTENDANCE_STATUS_VALUES.ABSENT;
        attendanceMap.set(dateKey, dayStatus);
      }
    });

    // Generate grid data for last 12 weeks
    const startDate = new Date(gridStart);
    // gridStart is already Monday-aligned; date keys stay literal/local per
    // INV-TIME-001, no UTC instant conversion.

    for (let week = 0; week < weeks; week++) {
      for (let day = 0; day < daysPerWeek; day++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + (week * 7) + day);
        
        // Skip weekends (Saturday = 6, Sunday = 0)
        if (date.getDay() === 0 || date.getDay() === 6) continue;
        
        const dateKey = localDateLabel(date)!;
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
  }, [attendanceRecords, studentId, gridStart]);

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Attendance Heatmap
        </CardTitle>
        <CardDescription>
          Visual representation of attendance patterns over time
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={24} sx={{ color: 'text.secondary' }} />
          </Box>
        ) : error ? (
          <ErrorState error={error} title="Attendance heatmap unavailable" retry={() => void refetch()} />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Legend */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.75rem' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('present'), borderRadius: 0.5 }} />
                <Box component="span">Present</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('late'), borderRadius: 0.5 }} />
                <Box component="span">Late</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('half_day'), borderRadius: 0.5 }} />
                <Box component="span">Half day</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('excused'), borderRadius: 0.5 }} />
                <Box component="span">Excused</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('absent'), borderRadius: 0.5 }} />
                <Box component="span">Absent</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ height: 12, width: 12, ...heatmapSwatchSx('unknown'), borderRadius: 0.5 }} />
                <Box component="span">No Data</Box>
              </Box>
            </Box>

            {/* Heatmap Grid */}
            <Box sx={{ overflowX: 'auto' }}>
            <Box sx={{ display: 'inline-block', minWidth: '100%' }}>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {/* Day labels */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mr: 1 }}>
                  <Box sx={{ height: 16 }} /> {/* Spacer for week labels */}
                  {days.map((day) => (
                    <Box
                      key={day}
                      sx={{ height: 16, fontSize: '0.75rem', color: 'text.secondary', display: 'flex', alignItems: 'center' }}
                    >
                      {day}
                    </Box>
                  ))}
                </Box>

                {/* Weeks */}
                {Array.from({ length: weeks }).map((_, weekIndex) => (
                  <Box key={weekIndex} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {/* Week number */}
                    <Box sx={{ height: 16, fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
                      W{weeks - weekIndex}
                    </Box>
                    {/* Days */}
                    {Array.from({ length: daysPerWeek }).map((_, dayIndex) => {
                      const dataPoint = attendanceData.find(
                        (d) => d.week === weekIndex && d.day === dayIndex
                      );
                      const cellLabel = dataPoint
                        ? `${dataPoint.date.toLocaleDateString()}: ${statusLabel(dataPoint.status)}`
                        : "No data";
                      return (
                        <Box
                          key={`week-${weekIndex}-day-${dayIndex}`}
                          sx={{ height: 16, width: 16, borderRadius: 0.5, cursor: 'pointer', transition: 'background-color 0.2s', ...heatmapStatusSx(dataPoint?.status || "none") }}
                          title={cellLabel}
                          role="img"
                          aria-label={cellLabel}
                        />
                      );
                    })}
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
          {attendanceData.length === 0 && !isLoading && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 2 }}>
              No attendance data available for the selected period.
            </Box>
          )}
        </Box>
        )}
      </CardContent>
    </Card>
  );
}
