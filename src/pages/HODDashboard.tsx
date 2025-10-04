import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HODDashboard } from "@/components/department-head/HODDashboard";
import { DepartmentAnalytics } from "@/components/department-head/DepartmentAnalytics";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { BookOpen, TrendingUp, Users, BarChart3 } from "lucide-react";

const HODDashboardPage = () => {
  // Mock data - in production, fetch from user's department
  const departmentId = "dept-1";
  const termId = "term-1";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BookOpen className="h-8 w-8" />
            Head of Department Dashboard
          </h1>
          <p className="text-muted-foreground">
            Monitor department performance, track assessment coverage, and verify grades
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">
              <TrendingUp className="h-4 w-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="analytics">
              <BarChart3 className="h-4 w-4 mr-2" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="verification">
              <Users className="h-4 w-4 mr-2" />
              Grade Verification
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <HODDashboard departmentId={departmentId} termId={termId} />
          </TabsContent>

          <TabsContent value="analytics">
            <DepartmentAnalytics />
          </TabsContent>

          <TabsContent value="verification">
            <div className="text-muted-foreground">
              Grade verification queue will be displayed here
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default HODDashboardPage;
