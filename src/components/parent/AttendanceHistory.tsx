import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Calendar, Clock, TrendingUp, AlertCircle } from "lucide-react";

export function AttendanceHistory() {
  const [selectedStudent, setSelectedStudent] = useState<string>("");

  // Mock data for demonstration
  const mockStudents = [
    { id: "1", name: "John Kamau", class: "Form 1 East", admissionNumber: "2024/001" },
    { id: "2", name: "Sarah Wanjiku", class: "Form 2 West", admissionNumber: "2024/002" },
  ];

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
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "absent":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case "late":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Student Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Select Student</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {mockStudents.map((student) => (
              <Card
                key={student.id}
                className={`cursor-pointer transition-colors ${
                  selectedStudent === student.id ? "ring-2 ring-primary" : "hover:bg-muted"
                }`}
                onClick={() => setSelectedStudent(student.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Calendar className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{student.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {student.class} • {student.admissionNumber}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedStudent && (
        <>
          {/* Attendance Summary */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-success" />
                  <p className="text-sm text-muted-foreground">Present</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-success">{attendanceStats.present}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <p className="text-sm text-muted-foreground">Absent</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-destructive">{attendanceStats.absent}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-warning" />
                  <p className="text-sm text-muted-foreground">Late</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-warning">{attendanceStats.late}</p>
                <p className="text-xs text-muted-foreground">Days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  <p className="text-sm text-muted-foreground">Attendance</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-primary">{attendanceStats.percentage}%</p>
                <p className="text-xs text-muted-foreground">Rate</p>
              </CardContent>
            </Card>
          </div>

          {/* Attendance Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span>Overall Attendance</span>
                  <span>{attendanceStats.percentage}%</span>
                </div>
                <Progress value={attendanceStats.percentage} className="h-3" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{attendanceStats.present} present out of {attendanceStats.totalDays} days</span>
                  <span>Target: 90%</span>
                </div>
              </div>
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
                  {mockAttendance.map((record, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{record.date}</TableCell>
                      <TableCell>{record.session}</TableCell>
                      <TableCell>{record.subject}</TableCell>
                      <TableCell>{record.teacher}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(record.status)}
                          <Badge variant={getStatusColor(record.status)}>
                            {record.status}
                          </Badge>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
