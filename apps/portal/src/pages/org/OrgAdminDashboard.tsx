/**
 * Org Admin Dashboard
 * Dashboard for school group administrators (org_admin role)
 * Multi-school overview, cross-school analytics, user management
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchOrgSchoolsWithCounts } from "@/lib/api/settings";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

import Box from "@mui/material/Box";
import { onActivate } from "@/lib/a11y/activate";

interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
}

interface OrgMetrics {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  activeSchools: number;
  schools: OrgSchool[];
}

export default function OrgAdminDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const { data: metrics, isLoading, error } = useQuery<OrgMetrics>({
    queryKey: ["org-admin-metrics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant");

      const schoolList = await fetchOrgSchoolsWithCounts();

      const totalStudents = schoolList.reduce((acc, s) => acc + s.student_count, 0);
      const totalStaff = schoolList.reduce((acc, s) => acc + s.staff_count, 0);
      const activeSchools = schoolList.filter(s => s.status === 'active').length;

      return {
        totalSchools: schoolList.length,
        totalStudents,
        totalStaff,
        activeSchools,
        schools: schoolList
      };
    },
    enabled: !!profile?.tenant_id,
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <PageHeader
          title="Organization Dashboard"
          description="Manage your school network"
        />
        <Card sx={{ mt: 3 }}>
          <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            Failed to load organization data. Please try again.
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
      <PageHeader
        title="Organization Dashboard"
        description="Manage your schools and view cross-school analytics"
      />

      {/* Key Metrics */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Schools</CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metrics?.totalSchools || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {metrics?.activeSchools || 0} active
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Students</CardTitle>
            <SchoolIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metrics?.totalStudents?.toLocaleString() || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>across all schools</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Staff</CardTitle>
            <PeopleIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metrics?.totalStaff?.toLocaleString() || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>teachers &amp; admins</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Avg Students/School</CardTitle>
            <TrendingUpIcon sx={{ height: 20, width: 20, color: 'warning.dark' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {metrics?.totalSchools ? Math.round((metrics.totalStudents || 0) / metrics.totalSchools) : 0}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>per school</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Schools List */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Schools in Network</CardTitle>
              <CardDescription>All schools managed under this organization</CardDescription>
            </div>
            <Button size="sm" onClick={() => void navigate("/owner/schools")}>
              <PersonAddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add School
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {metrics?.schools?.length ? (
              metrics.schools.map((school) => (
                <Box
                  key={school.id} sx={{ transition: 'color 150ms, background-color 150ms', display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                  role="button" tabIndex={0}
                  onClick={() => void navigate("/owner/schools")}
                  onKeyDown={onActivate(() => void navigate("/owner/schools"))}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box sx={{ width: '40px', height: '40px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', opacity: 0.1 }}>
                      <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                    </Box>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{school.name}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {school.student_count} students · {school.staff_count} staff
                      </Box>
                    </div>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Badge variant={school.status === 'active' ? 'default' : 'secondary'}>
                      {school.status}
                    </Badge>
                    <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  </Box>
                </Box>
              ))
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <p>No schools in this organization yet</p>
                <Button variant="outline" sx={{ mt: 2 }} onClick={() => void navigate("/owner/schools")}>
                  Add Your First School
                </Button>
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => void navigate("/admin/users-roles")} onKeyDown={onActivate(() => void navigate("/admin/users-roles"))}>
          <CardContent sx={{ py: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <PeopleIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            <div>
              <Box component="p" sx={{ fontWeight: 500 }}>Manage Users</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Across all schools</Box>
            </div>
          </CardContent>
        </Card>

        <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => void navigate("/owner/billing")} onKeyDown={onActivate(() => void navigate("/owner/billing"))}>
          <CardContent sx={{ py: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <CreditCardIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            <div>
              <Box component="p" sx={{ fontWeight: 500 }}>Billing &amp; Plans</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Subscription management</Box>
            </div>
          </CardContent>
        </Card>

        <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => void navigate("/owner/settings")} onKeyDown={onActivate(() => void navigate("/owner/settings"))}>
          <CardContent sx={{ py: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <SettingsIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            <div>
              <Box component="p" sx={{ fontWeight: 500 }}>Organization Settings</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Configure org preferences</Box>
            </div>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
