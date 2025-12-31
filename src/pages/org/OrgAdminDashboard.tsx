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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "@/lib/utils";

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

      // Get all schools in the organization
      const { data: schools, error: schoolsError } = await supabase
        .from("schools")
        .select(`
          id,
          name,
          status,
          students:students(count),
          staff:staff(count)
        `)
        .eq("tenant_id", profile.tenant_id);
      
      if (schoolsError) throw schoolsError;

      const schoolList: OrgSchool[] = (schools || []).map((s: { id: string; name: string; status: string; students: { count: number }[]; staff: { count: number }[] }) => ({
        id: s.id,
        name: s.name,
        status: s.status || 'active',
        student_count: s.students?.[0]?.count || 0,
        staff_count: s.staff?.[0]?.count || 0,
      }));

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
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <PageHeader 
          title="Organization Dashboard" 
          description="Manage your school network"
        />
        <Card className="mt-6">
          <CardContent className="py-8 text-center text-muted-foreground">
            Failed to load organization data. Please try again.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader 
        title="Organization Dashboard" 
        description="Manage your schools and view cross-school analytics"
      />

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Schools</CardTitle>
            <BusinessIcon className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalSchools || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics?.activeSchools || 0} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Students</CardTitle>
            <SchoolIcon className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalStudents?.toLocaleString() || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">across all schools</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Staff</CardTitle>
            <PeopleIcon className="h-5 w-5 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalStaff?.toLocaleString() || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">teachers & admins</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Students/School</CardTitle>
            <TrendingUpIcon className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics?.totalSchools ? Math.round((metrics.totalStudents || 0) / metrics.totalSchools) : 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">per school</p>
          </CardContent>
        </Card>
      </div>

      {/* Schools List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Schools in Network</CardTitle>
              <CardDescription>All schools managed under this organization</CardDescription>
            </div>
            <Button size="sm" onClick={() => navigate("/org/schools/new")}>
              <PersonAddIcon className="h-4 w-4 mr-2" />
              Add School
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {metrics?.schools?.length ? (
              metrics.schools.map((school) => (
                <div 
                  key={school.id} 
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                  onClick={() => navigate(`/org/schools/${school.id}`)}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <BusinessIcon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{school.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {school.student_count} students · {school.staff_count} staff
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={school.status === 'active' ? 'default' : 'secondary'}>
                      {school.status}
                    </Badge>
                    <ArrowForwardIcon className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No schools in this organization yet</p>
                <Button variant="outline" className="mt-4" onClick={() => navigate("/org/schools/new")}>
                  Add Your First School
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/org/users")}>
          <CardContent className="py-6 flex items-center gap-4">
            <PeopleIcon className="h-8 w-8 text-primary" />
            <div>
              <p className="font-medium">Manage Users</p>
              <p className="text-sm text-muted-foreground">Across all schools</p>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/org/billing")}>
          <CardContent className="py-6 flex items-center gap-4">
            <CreditCardIcon className="h-8 w-8 text-primary" />
            <div>
              <p className="font-medium">Billing & Plans</p>
              <p className="text-sm text-muted-foreground">Subscription management</p>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/org/settings")}>
          <CardContent className="py-6 flex items-center gap-4">
            <SettingsIcon className="h-8 w-8 text-primary" />
            <div>
              <p className="font-medium">Organization Settings</p>
              <p className="text-sm text-muted-foreground">Configure org preferences</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
