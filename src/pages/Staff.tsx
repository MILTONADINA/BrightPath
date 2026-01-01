import { useState, useEffect } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useStaffStats } from "@/hooks/useStaff";
import { StaffDirectoryTab } from "@/components/staff/StaffDirectoryTab";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";
import { TeacherAssignmentsTab } from "@/components/staff/TeacherAssignmentsTab";
import { InviteUserDialog } from "@/components/admin/InviteUserDialog";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useSearchParams } from "react-router-dom";

const Staff = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("directory");
  const { data: stats } = useStaffStats();
  const { canPerformAction } = useCapabilities();
  const canManageStaff = canPerformAction("manage_staff");

  // Handle query params from Admin Dashboard quick actions
  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "invite" && canManageStaff) {
      setActiveTab("invitations");
      setInviteDialogOpen(true);
      // Clear the action param after handling
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, canManageStaff]);

  return (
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
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "all" ? "ring-2 ring-primary" : ""
            }`}
            onClick={() => setSelectedFilter("all")}
            aria-label="Filter by all staff members"
          >
            <div className="w-full p-8 sm:p-6">
              <div className="flex items-center gap-3 sm:gap-2 pb-3 sm:pb-2">
                <PeopleIcon className="h-6 w-6 sm:h-4 sm:w-4 text-primary" aria-hidden="true" />
                <span className="text-base sm:text-sm text-muted-foreground">Total Staff</span>
              </div>
              <span className="text-3xl sm:text-2xl font-bold">{stats?.totalStaff || 0}</span>
            </div>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "teacher" ? "ring-2 ring-success" : ""
            }`}
            onClick={() => setSelectedFilter("teacher")}
            aria-label="Filter by teachers only"
          >
            <div className="w-full p-8 sm:p-6">
              <div className="flex items-center gap-3 sm:gap-2 pb-3 sm:pb-2">
                <HowToRegIcon className="h-6 w-6 sm:h-4 sm:w-4 text-success" aria-hidden="true" />
                <span className="text-base sm:text-sm text-muted-foreground">Teachers</span>
              </div>
              <span className="text-3xl sm:text-2xl font-bold text-success">{stats?.teachers || 0}</span>
            </div>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "admin" ? "ring-2 ring-warning" : ""
            }`}
            onClick={() => setSelectedFilter("admin")}
            aria-label="Filter by administrative staff"
          >
            <div className="w-full p-8 sm:p-6">
              <div className="flex items-center gap-3 sm:gap-2 pb-3 sm:pb-2">
                <BusinessIcon className="h-6 w-6 sm:h-4 sm:w-4 text-warning" aria-hidden="true" />
                <span className="text-base sm:text-sm text-muted-foreground">Admin</span>
              </div>
              <span className="text-3xl sm:text-2xl font-bold text-warning">{stats?.admin || 0}</span>
            </div>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] touch-manipulation ${
              selectedFilter === "support" ? "ring-2 ring-blue-500" : ""
            }`}
            onClick={() => setSelectedFilter("support")}
            aria-label="Filter by support staff"
          >
            <div className="w-full p-8 sm:p-6">
              <div className="flex items-center gap-3 sm:gap-2 pb-3 sm:pb-2">
                <MenuBookIcon className="h-6 w-6 sm:h-4 sm:w-4 text-blue-500" aria-hidden="true" />
                <span className="text-base sm:text-sm text-muted-foreground">Support</span>
              </div>
              <span className="text-3xl sm:text-2xl font-bold text-blue-500">{stats?.support || 0}</span>
            </div>
          </Button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6 sm:space-y-6">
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
            <TabsContent value="invitations" className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold">Invite Users</h2>
                  <p className="text-muted-foreground">
                    Add staff, students, or parents to your school
                  </p>
                </div>
                <Button onClick={() => setInviteDialogOpen(true)}>
                  <PersonAddIcon className="h-4 w-4 mr-2" />
                  Invite User
                </Button>
              </div>
              <InviteUserDialog
                open={inviteDialogOpen}
                onOpenChange={setInviteDialogOpen}
                onSuccess={() => setInviteDialogOpen(false)}
              />
            </TabsContent>
          )}
        </Tabs>
    </div>
  );
};

export default Staff;
