import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateExamScheduleDialog } from "./ExamScheduleDialog";
import { Box } from "@mui/material";

export function ExamSchedulingTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Mock data
  const scheduledExams = [
    {
      id: "1",
      subject: "Mathematics",
      class: "Form 4 East",
      date: "2024-02-15",
      time: "08:00 - 10:00",
      duration: 120,
      room: "Hall A",
      invigilator: "Mr. Ochieng",
      status: "scheduled",
      conflicts: 0,
    },
    {
      id: "2",
      subject: "English",
      class: "Form 4 East",
      date: "2024-02-15",
      time: "11:00 - 13:00",
      duration: 120,
      room: "Hall A",
      invigilator: "Ms. Wanjiku",
      status: "scheduled",
      conflicts: 0,
    },
    {
      id: "3",
      subject: "Chemistry",
      class: "Form 3 West",
      date: "2024-02-15",
      time: "08:00 - 10:00",
      duration: 120,
      room: "Lab 1",
      invigilator: "Mr. Ochieng",
      status: "conflict",
      conflicts: 1,
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "scheduled":
        return "default";
      case "conflict":
        return "destructive";
      case "completed":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "scheduled":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "conflict":
        return <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default:
        return null;
    }
  };

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
        <div>
          <Box component="h2" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Exam Scheduling</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { md: '0.75rem' } }}>
            Schedule and manage examination timetables
          </Box>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} sx={{ width: { sm: 'auto' }, minHeight: { sm: '40px' } }}>
          <AddIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
          Schedule Exam
        </Button>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ display: 'grid', gap: { sm: 1.5 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Total Exams</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, mt: 0.5 }}>{scheduledExams.length}</Box>
              </div>
              <CalendarTodayIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Scheduled</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'success.main', mt: 0.5 }}>
                  {scheduledExams.filter((e) => e.status === "scheduled").length}
                </Box>
              </div>
              <CheckCircleIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'success.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Conflicts</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                  {scheduledExams.filter((e) => e.status === "conflict").length}
                </Box>
              </div>
              <WarningIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'error.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: { sm: '0.75rem', md: '0.625rem' }, color: 'text.secondary' }}>Total Hours</Box>
                <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700, mt: 0.5 }}>
                  {scheduledExams.reduce((sum, e) => sum + e.duration, 0) / 60}h
                </Box>
              </div>
              <AccessTimeIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'warning.main', flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Exam Schedule */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { md: '1rem' } }}>Examination Schedule</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '0.75rem' } }}>All scheduled exams with details</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Invigilator</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scheduledExams.map((exam) => (
                <TableRow key={exam.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{exam.subject}</TableCell>
                  <TableCell>{exam.class}</TableCell>
                  <TableCell>{exam.date}</TableCell>
                  <TableCell>{exam.time}</TableCell>
                  <TableCell>{exam.duration} min</TableCell>
                  <TableCell>{exam.room}</TableCell>
                  <TableCell>{exam.invigilator}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getStatusIcon(exam.status)}
                      <Badge variant={getStatusColor(exam.status)}>
                        {exam.status}
                      </Badge>
                      {exam.conflicts > 0 && (
                        <Badge variant="destructive">{exam.conflicts} conflict</Badge>
                      )}
                    </Box>
                  </TableCell>
                   <TableCell>
                     <Button variant="ghost" size="sm" sx={{ minHeight: { sm: '36px' } }}>
                       Edit
                     </Button>
                   </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Conflicts Alert */}
      {scheduledExams.some((e) => e.status === "conflict") && (
        <Card sx={{ borderColor: 'error.main', border: 1 }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              Scheduling Conflicts Detected
            </CardTitle>
            <CardDescription>
              The following conflicts need to be resolved before exams can proceed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ p: 1.5, border: 1, borderColor: 'error.main', borderRadius: 2 }}>
                <Box component="p" sx={{ fontWeight: 500 }}>Invigilator Double Booking</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Mr. Ochieng is scheduled for Mathematics (Form 4 East) and Chemistry
                  (Form 3 West) at the same time (08:00 - 10:00 on 2024-02-15)
                </Box>
                <Button size="sm" variant="outline" sx={{ mt: 1 }}>
                  Resolve Conflict
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      <CreateExamScheduleDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </Box>
  );
}
