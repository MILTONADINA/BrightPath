import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Download, FileText, TrendingUp, TrendingDown } from "lucide-react";

const Grades = () => {
  const [selectedTerm, setSelectedTerm] = useState("term-2");
  const [selectedClass, setSelectedClass] = useState("all");

  // Demo data
  const exams = [
    {
      id: "EX001",
      name: "Mid-Term Mathematics",
      class: "Form 4B",
      date: "2025-02-15",
      status: "Completed",
      submitted: 45,
      total: 45,
      avgScore: 78.5
    },
    {
      id: "EX002",
      name: "End Term English",
      class: "Grade 8A",
      date: "2025-03-20",
      status: "In Progress",
      submitted: 32,
      total: 40,
      avgScore: 72.3
    },
    {
      id: "EX003",
      name: "Physics Practical",
      class: "Form 3A",
      date: "2025-02-28",
      status: "Pending",
      submitted: 0,
      total: 38,
      avgScore: 0
    },
  ];

  const recentGrades = [
    {
      student: "Sarah Mwangi",
      subject: "Mathematics",
      exam: "Mid-Term",
      score: 92,
      grade: "A",
      trend: "up"
    },
    {
      student: "John Ochieng",
      subject: "English",
      exam: "Essay",
      score: 76,
      grade: "B",
      trend: "down"
    },
    {
      student: "Mary Kamau",
      subject: "Chemistry",
      exam: "Lab Test",
      score: 88,
      grade: "A-",
      trend: "up"
    },
  ];

  const stats = [
    { label: "Total Exams", value: "45", change: "+8 this term" },
    { label: "Pending Grading", value: "12", change: "3 urgent" },
    { label: "Avg. Performance", value: "76.8%", change: "+3.2% from last term" },
    { label: "Pass Rate", value: "94.2%", change: "+1.5%" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Grades & Exams</h1>
            <p className="text-muted-foreground">
              Manage assessments, record grades, and generate reports
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              Report Cards
            </Button>
            <Button variant="accent">
              <Plus className="mr-2 h-4 w-4" />
              New Exam
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          {stats.map((stat, index) => (
            <Card key={index}>
              <CardHeader className="pb-2">
                <CardDescription>{stat.label}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.change}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <CardTitle>Examinations</CardTitle>
              <div className="flex gap-2">
                <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select term" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="term-1">Term 1, 2025</SelectItem>
                    <SelectItem value="term-2">Term 2, 2025</SelectItem>
                    <SelectItem value="term-3">Term 3, 2025</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    <SelectItem value="form-4b">Form 4B</SelectItem>
                    <SelectItem value="grade-8a">Grade 8A</SelectItem>
                    <SelectItem value="form-3a">Form 3A</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Avg. Score</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="font-medium">{exam.id}</TableCell>
                    <TableCell>{exam.name}</TableCell>
                    <TableCell>{exam.class}</TableCell>
                    <TableCell>{exam.date}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          exam.status === "Completed"
                            ? "default"
                            : exam.status === "In Progress"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {exam.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {exam.submitted}/{exam.total}
                    </TableCell>
                    <TableCell>
                      <span className={exam.avgScore > 75 ? "text-success font-medium" : ""}>
                        {exam.avgScore > 0 ? `${exam.avgScore}%` : "N/A"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        Enter Grades
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Grade Submissions</CardTitle>
            <CardDescription>Latest grades entered into the system</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentGrades.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between border-b pb-4 last:border-0"
                >
                  <div className="flex items-center gap-4">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      item.grade.startsWith('A') ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary'
                    }`}>
                      <span className="font-bold">{item.grade}</span>
                    </div>
                    <div>
                      <p className="font-medium">{item.student}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.subject} - {item.exam}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-2xl font-bold">{item.score}%</span>
                    {item.trend === "up" ? (
                      <TrendingUp className="h-5 w-5 text-success" />
                    ) : (
                      <TrendingDown className="h-5 w-5 text-destructive" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Grades;
