import MuiButton from "@mui/material/Button";
import { useState, useEffect } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PeopleIcon from "@mui/icons-material/People";
import { ErrorState } from "@/components/shared/ErrorState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useStaffStats } from "@/hooks/useStaff";
import { StaffDirectoryTab } from "@/components/staff/StaffDirectoryTab";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";
import { TeacherAssignmentsTab } from "@/components/staff/TeacherAssignmentsTab";
import { useCapabilities } from "@/hooks/useCapabilities";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import { portalRouteInBuild } from "@/routes/release-profile-routes";

// FR-003 / O-13-1: the departments operations are absent from the release
// build, so the Departments tab is too (the screen calls /departments only).
const DEPARTMENTS_IN_BUILD = portalRouteInBuild("/departments");

const Staff = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [createDialogRequest, setCreateDialogRequest] = useState(0);
  const [activeTab, setActiveTab] = useState("directory");
  const { data: stats, error: statsError, refetch: refetchStats } = useStaffStats();
  const { canPerformAction } = useCapabilities();
  const canManageStaff = canPerformAction("create_staff");

  // Handle query params from Admin Dashboard quick actions
  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "invite" && canManageStaff) {
      setActiveTab("directory");
      setCreateDialogRequest((request) => request + 1);
      // Clear the action param after handling
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, canManageStaff]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Staff Management</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '1rem' }, mt: { sm: 0.5 } }}>
            Manage staff directory, departments, and teacher assignments
          </Box>
          <MuiButton component={RouterLink} to="/staff/duty-assignments" variant="outlined" sx={{ minHeight: 48, mt: 1 }}>
            Staff duty assignments
          </MuiButton>
        </div>

        {/* INV-TRUTH-001: failed totals are an error panel, never three zero cards. */}
        {statsError ? (
          <ErrorState
            error={statsError}
            title="Failed to load staff totals"
            message="Staff totals are unavailable. Please try again."
            retry={() => void refetchStats()}
          />
        ) : <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, 1fr)' } }}>
          <Button
            variant="ghost"
            sx={{ height: 'auto', p: 0, border: 1, borderRadius: 2, borderColor: selectedFilter === 'all' ? 'primary.main' : 'divider', boxShadow: 1, '&:hover': { boxShadow: 3 } }}
            onClick={() => setSelectedFilter("all")}
            aria-label="Filter by all staff members"
          >
            <Box sx={{ width: '100%', p: { xs: 4, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, pb: { xs: 1.5, sm: 1 } }}>
                <PeopleIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'primary.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Total Staff</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700 }}>{stats?.totalStaff || 0}</Box>
            </Box>
          </Button>
          <Button
            variant="ghost"
            sx={{ height: 'auto', p: 0, border: 1, borderRadius: 2, borderColor: selectedFilter === 'teacher' ? 'success.main' : 'divider', boxShadow: 1, '&:hover': { boxShadow: 3 } }}
            onClick={() => setSelectedFilter("teacher")}
            aria-label="Filter by teachers only"
          >
            <Box sx={{ width: '100%', p: { xs: 4, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, pb: { xs: 1.5, sm: 1 } }}>
                <HowToRegIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main' }} aria-hidden="true" />
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Teachers</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>{stats?.teachers || 0}</Box>
            </Box>
          </Button>
          <Button
            variant="ghost"
            sx={{ height: 'auto', p: 0, border: 1, borderRadius: 2, borderColor: selectedFilter === 'non_teaching' ? 'warning.main' : 'divider', boxShadow: 1, '&:hover': { boxShadow: 3 } }}
            onClick={() => setSelectedFilter("non_teaching")}
            aria-label="Filter by non-teaching staff"
          >
            <Box sx={{ width: '100%', p: { xs: 4, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, pb: { xs: 1.5, sm: 1 } }}>
                <BusinessIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'warning.main' }} aria-hidden="true" />
                {/* INV-TRUTH-002: this is the server's whole nonTeaching count;
                    no applied column supports an invented admin/support split. */}
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Non-teaching</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>{stats?.nonTeaching || 0}</Box>
            </Box>
          </Button>
        </Box>}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' } }}>
            <TabsTrigger value="directory" sx={{ flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Staff Directory</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Staff</Box>
            </TabsTrigger>
            {DEPARTMENTS_IN_BUILD && (
              <TabsTrigger value="departments" sx={{ flex: 1 }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Departments</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Depts</Box>
              </TabsTrigger>
            )}
            <TabsTrigger value="assignments" sx={{ flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Teacher Assignments</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Assign</Box>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="directory">
            <StaffDirectoryTab
              initialRoleFilter={selectedFilter}
              createDialogRequest={createDialogRequest}
            />
          </TabsContent>

          {DEPARTMENTS_IN_BUILD && (
            <TabsContent value="departments">
              <DepartmentsTab />
            </TabsContent>
          )}

          <TabsContent value="assignments">
            <TeacherAssignmentsTab />
          </TabsContent>

        </Tabs>
    </Box>
  );
};

export default Staff;
