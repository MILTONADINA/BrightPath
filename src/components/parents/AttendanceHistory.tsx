import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Box } from "@mui/material";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AttendanceHistoryProps {
  studentId: string;
}

export function AttendanceHistory({ studentId }: AttendanceHistoryProps) {

  const mockAttendance = [
    {
      date: "2024-01-15",
      status: "present",
      session: "Morning",
      subject: "Mathematics",
      teacher: "Mr. Ochieng",
    },
    {
      date: "2024-01-14",
      status: "present",
      session: "Afternoon",
      subject: "English",
      teacher: "Ms. Wanjiku",
    },
    {
      date: "2024-01-13",
      status: "absent",
      session: "Morning",
      subject: "Science",
      teacher: "Mr. Kimani",
    },
    {
      date: "2024-01-12",
      status: "present",
      session: "Afternoon",
      subject: "Kiswahili",
      teacher: "Ms. Muthoni",
    },
    {
      date: "2024-01-11",
      status: "late",
      session: "Morning",
      subject: "Mathematics",
      teacher: "Mr. Ochieng",
    },
  ];

  const attendanceStats = {
    totalDays: 30,
    present: 25,
    absent: 3,
    late: 2,
    percentage: 83.3,
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "present":
        return "default";
      case "absent":
        return "destructive";
      case "late":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "present":
        return <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "absent":
        return <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "late":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default:
        return null;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {studentId && (
        <>
          {/* Attendance Summary */}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Present</Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{attendanceStats.present}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Days</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Absent</Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{attendanceStats.absent}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Days</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Late</Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{attendanceStats.late}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Days</Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance</Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>{attendanceStats.percentage}%</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Rate</Box>
              </CardContent>
            </Card>
          </Box>

          {/* Attendance Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <span>Overall Attendance</span>
                  <span>{attendanceStats.percentage}%</span>
                </Box>
                <Progress value={attendanceStats.percentage} sx={{ height: 12 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                  <span>{attendanceStats.present} present out of {attendanceStats.totalDays} days</span>
                  <span>Target: 90%</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          {/* Recent Attendance */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Teacher</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockAttendance.map((record) => (
                    <TableRow key={`${record.date}-${record.session}`}>
                      <TableCell sx={{ fontWeight: 500 }}>{record.date}</TableCell>
                      <TableCell>{record.session}</TableCell>
                      <TableCell>{record.subject}</TableCell>
                      <TableCell>{record.teacher}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {getStatusIcon(record.status)}
                          <Badge variant={getStatusColor(record.status)}>
                            {record.status}
                          </Badge>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
