import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useStaffStats } from "@/hooks/useStaff";
import { StaffDirectoryTab } from "@/components/staff/StaffDirectoryTab";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";
import { TeacherAssignmentsTab } from "@/components/staff/TeacherAssignmentsTab";
import { UserInvitationForm } from "@/components/admin/UserInvitationForm";
import { Users, UserCheck, Building2, BookOpen } from "lucide-react";
import { ProtectedFeature, usePermission } from "@/lib/rbac";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

const Staff = () => {
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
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
      <div className="space-y-6 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl sm:text-3xl font-bold">Staff Management</h1>
          <p className="text-muted-foreground text-lg sm:text-base mt-2 sm:mt-1">
            Manage staff directory, departments, and teacher assignments
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-4 sm:gap-4 grid-cols-2 md:grid-cols-4">
          <Card 
            className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "all" ? "ring-2 ring-primary" : ""
            }`}
            onClick={() => setSelectedFilter("all")}
          >
            <CardHeader className="pb-3 sm:pb-2">
              <div className="flex items-center gap-3 sm:gap-2">
                <Users className="h-6 w-6 sm:h-4 sm:w-4 text-primary" />
                <p className="text-base sm:text-sm text-muted-foreground">Total Staff</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">{stats?.totalStaff || 0}</p>
            </CardContent>
          </Card>
          <Card 
            className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "teacher" ? "ring-2 ring-success" : ""
            }`}
            onClick={() => setSelectedFilter("teacher")}
          >
            <CardHeader className="pb-3 sm:pb-2">
              <div className="flex items-center gap-3 sm:gap-2">
                <UserCheck className="h-6 w-6 sm:h-4 sm:w-4 text-success" />
                <p className="text-base sm:text-sm text-muted-foreground">Teachers</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold text-success">{stats?.teachers || 0}</p>
            </CardContent>
          </Card>
          <Card 
            className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "admin" ? "ring-2 ring-warning" : ""
            }`}
            onClick={() => setSelectedFilter("admin")}
          >
            <CardHeader className="pb-3 sm:pb-2">
              <div className="flex items-center gap-3 sm:gap-2">
                <Building2 className="h-6 w-6 sm:h-4 sm:w-4 text-warning" />
                <p className="text-base sm:text-sm text-muted-foreground">Admin</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold text-warning">{stats?.admin || 0}</p>
            </CardContent>
          </Card>
          <Card 
            className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "support" ? "ring-2 ring-blue-500" : ""
            }`}
            onClick={() => setSelectedFilter("support")}
          >
            <CardHeader className="pb-3 sm:pb-2">
              <div className="flex items-center gap-3 sm:gap-2">
                <BookOpen className="h-6 w-6 sm:h-4 sm:w-4 text-blue-500" />
                <p className="text-base sm:text-sm text-muted-foreground">Support</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold text-blue-500">{stats?.support || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="directory" className="space-y-6 sm:space-y-6">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="directory" className="flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Staff Directory</span>
              <span className="sm:hidden">Staff</span>
            </TabsTrigger>
            <TabsTrigger value="departments" className="flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Departments</span>
              <span className="sm:hidden">Depts</span>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Teacher Assignments</span>
              <span className="sm:hidden">Assign</span>
            </TabsTrigger>
            {canManageStaff && (
              <TabsTrigger value="invitations" className="flex-1 sm:flex-initial">
                <span className="hidden sm:inline">Invite Users</span>
                <span className="sm:hidden">Invite</span>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="directory">
            <StaffDirectoryTab initialRoleFilter={selectedFilter} />
          </TabsContent>

          <TabsContent value="departments">
            <DepartmentsTab />
          </TabsContent>

          <TabsContent value="assignments">
            <TeacherAssignmentsTab />
          </TabsContent>

          {canManageStaff && (
            <TabsContent value="invitations">
              <UserInvitationForm />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Staff;
