import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssessmentsTab } from "@/components/grades/AssessmentsTab";
import { GradeEntryTab } from "@/components/grades/GradeEntryTab";
import { ProtectedFeature } from "@/lib/rbac";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const Grades = () => {
  const { roles } = useAuth();
  
  // Check if user has any grade-related permissions
  const canViewGrades = roles.some(r => 
    ['admin', 'teacher', 'exam_officer', 'student', 'parent'].includes(r.role)
  );

  if (!canViewGrades) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access grades and assessments.
          </AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Grades & Assessments</h1>
          <p className="text-muted-foreground">
            Manage exams, tests, and student grades
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="assessments" className="space-y-6">
          <TabsList>
            <ProtectedFeature permission="create_assessments">
              <TabsTrigger value="assessments">Assessments</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="enter_grades">
              <TabsTrigger value="grade-entry">Grade Entry</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_own_grades">
              <TabsTrigger value="my-grades">My Grades</TabsTrigger>
            </ProtectedFeature>
          </TabsList>

          <ProtectedFeature permission="create_assessments">
            <TabsContent value="assessments">
              <AssessmentsTab />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="enter_grades">
            <TabsContent value="grade-entry">
              <GradeEntryTab />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="view_own_grades">
            <TabsContent value="my-grades">
              <StudentGradesView />
            </TabsContent>
          </ProtectedFeature>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

// Student grades view component
function StudentGradesView() {
  // TODO: Implement student grades view
  return (
    <div className="text-center py-12">
      <p className="text-muted-foreground">
        Student grades view coming soon
      </p>
    </div>
  );
}

export default Grades;