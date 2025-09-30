import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useStaffStats } from "@/hooks/useStaff";
import { StaffDirectoryTab } from "@/components/staff/StaffDirectoryTab";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";
import { TeacherAssignmentsTab } from "@/components/staff/TeacherAssignmentsTab";
import { Users, UserCheck, Building2, BookOpen } from "lucide-react";
import { ProtectedFeature, usePermission } from "@/lib/rbac";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

const Staff = () => {
  const { data: stats } = useStaffStats();
  const canManageStaff = usePermission("manage_staff");
  const canViewStaff = usePermission("view_staff");

  if (!canViewStaff && !canManageStaff) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access staff management.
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
          <h1 className="text-3xl font-bold">Staff Management</h1>
          <p className="text-muted-foreground">
            Manage staff directory, departments, and teacher assignments
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <p className="text-sm text-muted-foreground">Total Staff</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats?.totalStaff || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Teachers</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">{stats?.teachers || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Admin</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-warning">{stats?.admin || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-500" />
                <p className="text-sm text-muted-foreground">Support</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-500">{stats?.support || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="directory" className="space-y-6">
          <TabsList>
            <TabsTrigger value="directory">Staff Directory</TabsTrigger>
            <TabsTrigger value="departments">Departments</TabsTrigger>
            <TabsTrigger value="assignments">Teacher Assignments</TabsTrigger>
          </TabsList>

          <TabsContent value="directory">
            <StaffDirectoryTab />
          </TabsContent>

          <TabsContent value="departments">
            <DepartmentsTab />
          </TabsContent>

          <TabsContent value="assignments">
            <TeacherAssignmentsTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Staff;
