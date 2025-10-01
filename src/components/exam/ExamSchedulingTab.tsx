import { useState } from "react";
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
import { Plus, Calendar, Clock, AlertTriangle, CheckCircle } from "lucide-react";
import { CreateExamScheduleDialog } from "./CreateExamScheduleDialog";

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
        return <CheckCircle className="h-4 w-4 text-success" />;
      case "conflict":
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Exam Scheduling</h2>
          <p className="text-muted-foreground">
            Schedule and manage examination timetables
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Schedule Exam
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Exams</p>
                <p className="text-2xl font-bold mt-1">{scheduledExams.length}</p>
              </div>
              <Calendar className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Scheduled</p>
                <p className="text-2xl font-bold text-success mt-1">
                  {scheduledExams.filter((e) => e.status === "scheduled").length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Conflicts</p>
                <p className="text-2xl font-bold text-destructive mt-1">
                  {scheduledExams.filter((e) => e.status === "conflict").length}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Hours</p>
                <p className="text-2xl font-bold mt-1">
                  {scheduledExams.reduce((sum, e) => sum + e.duration, 0) / 60}h
                </p>
              </div>
              <Clock className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exam Schedule */}
      <Card>
        <CardHeader>
          <CardTitle>Examination Schedule</CardTitle>
          <CardDescription>All scheduled exams with details</CardDescription>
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
                  <TableCell className="font-medium">{exam.subject}</TableCell>
                  <TableCell>{exam.class}</TableCell>
                  <TableCell>{exam.date}</TableCell>
                  <TableCell>{exam.time}</TableCell>
                  <TableCell>{exam.duration} min</TableCell>
                  <TableCell>{exam.room}</TableCell>
                  <TableCell>{exam.invigilator}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(exam.status)}
                      <Badge variant={getStatusColor(exam.status)}>
                        {exam.status}
                      </Badge>
                      {exam.conflicts > 0 && (
                        <Badge variant="destructive">{exam.conflicts} conflict</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">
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
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Scheduling Conflicts Detected
            </CardTitle>
            <CardDescription>
              The following conflicts need to be resolved before exams can proceed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="p-3 border border-destructive rounded-lg">
                <p className="font-medium">Invigilator Double Booking</p>
                <p className="text-sm text-muted-foreground">
                  Mr. Ochieng is scheduled for Mathematics (Form 4 East) and Chemistry
                  (Form 3 West) at the same time (08:00 - 10:00 on 2024-02-15)
                </p>
                <Button size="sm" variant="outline" className="mt-2">
                  Resolve Conflict
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <CreateExamScheduleDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
