import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface UsageData {
  school_id: string;
  school_name: string;
  students_count: number;
  staff_count: number;
  plan_tier: string;
  quota_students: number;
  quota_staff: number;
}

export function UsageMonitoringTab() {
  const { profile } = useAuth();

  const { data: usageData, isLoading } = useQuery({
    queryKey: ["network-usage", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      try {
        const data = await invokeEdgeFunction<UsageData[]>("get-network-usage", {
          tenant_id: profile.tenant_id,
        });
        return data || [];
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Usage fetch error:", error);
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });

  if (isLoading) {
    return <LoadingSpinner />;
  }

  const totalStudents = usageData?.reduce((sum, s) => sum + s.students_count, 0) || 0;
  const totalStaff = usageData?.reduce((sum, s) => sum + s.staff_count, 0) || 0;
  const totalQuotaStudents = usageData?.reduce((sum, s) => sum + s.quota_students, 0) || 0;
  const totalQuotaStaff = usageData?.reduce((sum, s) => sum + s.quota_staff, 0) || 0;

  const studentUsagePercent = totalQuotaStudents > 0 ? (totalStudents / totalQuotaStudents) * 100 : 0;
  const staffUsagePercent = totalQuotaStaff > 0 ? (totalStaff / totalQuotaStaff) * 100 : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Network-wide Summary */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStudents}</Box>
            <Progress value={studentUsagePercent} sx={{ mt: 1 }} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {totalStudents} of {totalQuotaStudents} ({studentUsagePercent.toFixed(1)}%)
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Staff</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStaff}</Box>
            <Progress value={staffUsagePercent} sx={{ mt: 1 }} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {totalStaff} of {totalQuotaStaff} ({staffUsagePercent.toFixed(1)}%)
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Schools</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{usageData?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              Institutions in network
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Per-School Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>School-by-School Usage</CardTitle>
          <CardDescription>
            Monitor quota usage across your network
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {usageData?.map((school) => {
              const studentPct = school.quota_students > 0
                ? (school.students_count / school.quota_students) * 100
                : 0;
              const staffPct = school.quota_staff > 0
                ? (school.staff_count / school.quota_staff) * 100
                : 0;
              const isNearLimit = studentPct > 85 || staffPct > 85;

              return (
                <Box key={school.school_id} sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderBottom: 1, borderColor: 'divider', pb: 2, '&:last-child': { border: 'none' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box>
                      <Box component="h4" sx={{ fontWeight: 600 }}>{school.school_name}</Box>
                      <Badge variant="outline" sx={{ mt: 0.5 }}>
                        {school.plan_tier}
                      </Badge>
                    </Box>
                    {isNearLimit && (
                      <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
                    )}
                  </Box>

                  <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>Students</Box>
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {school.students_count} / {school.quota_students}
                        </Box>
                      </Box>
                      <Progress value={studentPct} />
                    </Box>

                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
                        <Box component="span" sx={{ color: 'text.secondary' }}>Staff</Box>
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {school.staff_count} / {school.quota_staff}
                        </Box>
                      </Box>
                      <Progress value={staffPct} />
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
