import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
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
    <div className="space-y-6">
      {/* Network-wide Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <SchoolIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStudents}</div>
            <Progress value={studentUsagePercent} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {totalStudents} of {totalQuotaStudents} ({studentUsagePercent.toFixed(1)}%)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStaff}</div>
            <Progress value={staffUsagePercent} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {totalStaff} of {totalQuotaStaff} ({staffUsagePercent.toFixed(1)}%)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Schools</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usageData?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-2">
              Institutions in network
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Per-School Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>School-by-School Usage</CardTitle>
          <CardDescription>
            Monitor quota usage across your network
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {usageData?.map((school) => {
              const studentPct = school.quota_students > 0
                ? (school.students_count / school.quota_students) * 100
                : 0;
              const staffPct = school.quota_staff > 0
                ? (school.staff_count / school.quota_staff) * 100
                : 0;
              const isNearLimit = studentPct > 85 || staffPct > 85;

              return (
                <div key={school.school_id} className="space-y-2 border-b pb-4 last:border-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold">{school.school_name}</h4>
                      <Badge variant="outline" className="mt-1">
                        {school.plan_tier}
                      </Badge>
                    </div>
                    {isNearLimit && (
                      <ErrorIcon className="h-5 w-5 text-destructive" />
                    )}
                  </div>

                  <div className="grid gap-2 md:grid-cols-2">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Students</span>
                        <span className="font-medium">
                          {school.students_count} / {school.quota_students}
                        </span>
                      </div>
                      <Progress value={studentPct} />
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Staff</span>
                        <span className="font-medium">
                          {school.staff_count} / {school.quota_staff}
                        </span>
                      </div>
                      <Progress value={staffPct} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
