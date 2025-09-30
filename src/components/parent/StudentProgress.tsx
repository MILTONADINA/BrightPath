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
import { useStudents } from "@/hooks/useStudents";
import { useStudentGrades } from "@/hooks/useGrades";
import { BookOpen, TrendingUp, Award, Download } from "lucide-react";

export function StudentProgress() {
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const { data: students } = useStudents();
  const { data: grades } = useStudentGrades(selectedStudent);

  // Mock data for demonstration
  const mockStudents = [
    { id: "1", name: "John Kamau", class: "Form 1 East", admissionNumber: "2024/001" },
    { id: "2", name: "Sarah Wanjiku", class: "Form 2 West", admissionNumber: "2024/002" },
  ];

  const mockGrades = [
    {
      subject: "Mathematics",
      term1: 85,
      term2: 78,
      term3: 92,
      average: 85,
      grade: "A",
      position: 3,
    },
    {
      subject: "English",
      term1: 72,
      term2: 80,
      term3: 75,
      average: 76,
      grade: "B",
      position: 5,
    },
    {
      subject: "Science",
      term1: 88,
      term2: 85,
      term3: 90,
      average: 88,
      grade: "A",
      position: 2,
    },
    {
      subject: "Kiswahili",
      term1: 70,
      term2: 75,
      term3: 78,
      average: 74,
      grade: "B",
      position: 8,
    },
  ];

  const overallAverage = mockGrades.reduce((sum, subject) => sum + subject.average, 0) / mockGrades.length;
  const overallGrade = overallAverage >= 80 ? "A" : overallAverage >= 70 ? "B" : overallAverage >= 60 ? "C" : "D";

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
                      <BookOpen className="h-5 w-5 text-primary" />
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
          {/* Overall Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Overall Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary">{overallAverage.toFixed(1)}%</div>
                  <p className="text-sm text-muted-foreground">Average Score</p>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-success">{overallGrade}</div>
                  <p className="text-sm text-muted-foreground">Overall Grade</p>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-warning">4/12</div>
                  <p className="text-sm text-muted-foreground">Class Position</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-sm mb-2">
                  <span>Progress</span>
                  <span>{overallAverage.toFixed(1)}%</span>
                </div>
                <Progress value={overallAverage} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  Subject Performance
                </span>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Download Report
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Term 1</TableHead>
                    <TableHead>Term 2</TableHead>
                    <TableHead>Term 3</TableHead>
                    <TableHead>Average</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Position</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockGrades.map((subject, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{subject.subject}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{subject.term1}%</span>
                          <Progress value={subject.term1} className="w-16 h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{subject.term2}%</span>
                          <Progress value={subject.term2} className="w-16 h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{subject.term3}%</span>
                          <Progress value={subject.term3} className="w-16 h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{subject.average}%</span>
                          <Progress value={subject.average} className="w-16 h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={subject.grade === "A" ? "default" : subject.grade === "B" ? "secondary" : "outline"}>
                          {subject.grade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {subject.position}/{mockGrades.length}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Recent Assessments */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Assessments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  { name: "Mathematics Test 3", score: 92, total: 100, date: "2024-01-15", grade: "A" },
                  { name: "English Essay", score: 75, total: 100, date: "2024-01-12", grade: "B" },
                  { name: "Science Practical", score: 88, total: 100, date: "2024-01-10", grade: "A" },
                ].map((assessment, index) => (
                  <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">{assessment.name}</p>
                      <p className="text-sm text-muted-foreground">{assessment.date}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{assessment.score}/{assessment.total}</p>
                      <Badge variant={assessment.grade === "A" ? "default" : "secondary"}>
                        {assessment.grade}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
