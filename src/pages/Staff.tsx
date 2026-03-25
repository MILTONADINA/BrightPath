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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Staff Management</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '1rem' }, mt: { sm: 0.5 } }}>
            Manage staff directory, departments, and teacher assignments
          </Box>
        </div>

        {/* Statistics Cards */}
        <Box sx={{ gap: { sm: 2 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] ${
              selectedFilter === "all" ? "ring-2 ring-primary" : ""
            }`}
            onClick={() => setSelectedFilter("all")}
            aria-label="Filter by all staff members"
          >
            <Box sx={{ p: { sm: 3 } ,  width: '100%', p: 4 }}>
              <Box sx={{ gap: { sm: 1 }, pb: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5 }}>
                <PeopleIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'primary.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Total Staff</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700 }}>{stats?.totalStaff || 0}</Box>
            </Box>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] ${
              selectedFilter === "teacher" ? "ring-2 ring-success" : ""
            }`}
            onClick={() => setSelectedFilter("teacher")}
            aria-label="Filter by teachers only"
          >
            <Box sx={{ p: { sm: 3 } ,  width: '100%', p: 4 }}>
              <Box sx={{ gap: { sm: 1 }, pb: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5 }}>
                <HowToRegIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Teachers</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>{stats?.teachers || 0}</Box>
            </Box>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] ${
              selectedFilter === "admin" ? "ring-2 ring-warning" : ""
            }`}
            onClick={() => setSelectedFilter("admin")}
            aria-label="Filter by administrative staff"
          >
            <Box sx={{ p: { sm: 3 } ,  width: '100%', p: 4 }}>
              <Box sx={{ gap: { sm: 1 }, pb: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5 }}>
                <BusinessIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'warning.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Admin</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>{stats?.admin || 0}</Box>
            </Box>
          </Button>
          <Button
            variant="ghost"
            className={`h-auto p-0 rounded-lg border bg-card/80 backdrop-blur-sm text-card-foreground shadow-sm transition-all hover:shadow-lg hover:scale-[1.02] ${
              selectedFilter === "support" ? "ring-2 ring-blue-500" : ""
            }`}
            onClick={() => setSelectedFilter("support")}
            aria-label="Filter by support staff"
          >
            <Box sx={{ p: { sm: 3 } ,  width: '100%', p: 4 }}>
              <Box sx={{ gap: { sm: 1 }, pb: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5 }}>
                <MenuBookIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'primary.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Support</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700, color: 'primary.main' }}>{stats?.support || 0}</Box>
            </Box>
          </Button>
        </Box>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' } }}>
            <TabsTrigger value="directory" sx={{ flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Staff Directory</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Staff</Box>
            </TabsTrigger>
            <TabsTrigger value="departments" sx={{ flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Departments</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Depts</Box>
            </TabsTrigger>
            <TabsTrigger value="assignments" sx={{ flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Teacher Assignments</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Assign</Box>
            </TabsTrigger>
            {canManageStaff && (
              <TabsTrigger value="invitations" sx={{ flex: 1 }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Invite Users</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Invite</Box>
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
            <TabsContent value="invitations" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Invite Users</Box>
                  <Box component="p" sx={{ color: 'text.secondary' }}>
                    Add staff, students, or parents to your school
                  </Box>
                </div>
                <Button onClick={() => setInviteDialogOpen(true)}>
                  <PersonAddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Invite User
                </Button>
              </Box>
              <InviteUserDialog
                open={inviteDialogOpen}
                onOpenChange={setInviteDialogOpen}
                onSuccess={() => setInviteDialogOpen(false)}
              />
            </TabsContent>
          )}
        </Tabs>
    </Box>
  );
};

export default Staff;
