import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AcademicAnalytics } from "./AcademicAnalytics";
import { AttendanceAnalytics } from "./AttendanceAnalytics";
import { FinancialAnalytics } from "./FinancialAnalytics";
import { StudentAnalytics } from "./StudentAnalytics";
import { AnalyticsExportDialog } from "./AnalyticsExportDialog";
import { BarChart3, Users, DollarSign, BookOpen, Download } from "lucide-react";

export function AnalyticsOverview() {
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  // Mock analytics data - in production, this would come from your actual data sources
  const analyticsData = {
    overview: [
      { metric: "Total Students", value: 850, change: "+12%" },
      { metric: "Attendance Rate", value: "92.3%", change: "+1.2%" },
      { metric: "Average GPA", value: 3.45, change: "+0.12" },
      { metric: "Collection Rate", value: "87.3%", change: "+3.2%" },
    ],
    academic: [
      { class: "Grade 10A", avgScore: 78.5, subjects: 8 },
      { class: "Grade 10B", avgScore: 75.2, subjects: 8 },
    ],
    attendance: [
      { week: "Week 1", rate: 94.5 },
      { week: "Week 2", rate: 92.3 },
    ],
    financial: [
      { category: "Tuition", collected: 450000, pending: 50000 },
      { category: "Activities", collected: 120000, pending: 15000 },
    ],
    students: [
      { grade: "Grade 10", count: 280, retention: "98%" },
      { grade: "Grade 11", count: 290, retention: "97%" },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h2>
          <p className="text-muted-foreground">
            Comprehensive insights into school performance
          </p>
        </div>
        <Button onClick={() => setExportDialogOpen(true)}>
          <Download className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">
            <BarChart3 className="mr-2 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="academic">
            <BookOpen className="mr-2 h-4 w-4" />
            Academic
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <Users className="mr-2 h-4 w-4" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="financial">
            <DollarSign className="mr-2 h-4 w-4" />
            Financial
          </TabsTrigger>
          <TabsTrigger value="students">
            <Users className="mr-2 h-4 w-4" />
            Students
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">850</div>
                <p className="text-xs text-muted-foreground">Active enrollments</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">92.3%</div>
                <p className="text-xs text-muted-foreground">+1.2% from last week</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average GPA</CardTitle>
                <BookOpen className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">3.45</div>
                <p className="text-xs text-muted-foreground">+0.12 from last term</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">87.3%</div>
                <p className="text-xs text-muted-foreground">+3.2% from last month</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="academic">
          <AcademicAnalytics />
        </TabsContent>

        <TabsContent value="attendance">
          <AttendanceAnalytics />
        </TabsContent>

        <TabsContent value="financial">
          <FinancialAnalytics />
        </TabsContent>

        <TabsContent value="students">
          <StudentAnalytics />
        </TabsContent>
      </Tabs>

      <AnalyticsExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        analyticsData={analyticsData}
      />
    </div>
  );
}