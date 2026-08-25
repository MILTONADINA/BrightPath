import { useQuery } from "@tanstack/react-query";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import BusinessIcon from "@mui/icons-material/Business";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";

interface NetworkUsage {
  tenants: number;
  active_users: number;
  students: number;
  api_calls: number | null;
  storage_gb: number | null;
  bandwidth_gb: number | null;
  period: string;
}

interface NetworkUsageResponse {
  success: boolean;
  usage: NetworkUsage;
}

export function UsageMonitoringTab() {
  const { profile } = useAuth();

  const { data: usage, isLoading, error, refetch } = useQuery({
    queryKey: ["network-usage", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const result = await invokeEdgeFunction<NetworkUsageResponse>("get-network-usage", {
        tenant_id: profile.tenant_id,
      });
      return result?.usage ?? null;
    },
    enabled: !!profile?.tenant_id,
  });

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Network usage could not be loaded"
        message="No usage totals are shown because the measurement failed."
        retry={() => { void refetch(); }}
      />
    );
  }

  if (!usage) {
    return (
      <Card>
        <CardHeader><CardTitle>Network Usage</CardTitle></CardHeader>
        <CardContent>Usage has not been measured for this organisation yet.</CardContent>
      </Card>
    );
  }

  const totalStudents = usage.students;
  const totalUsers = usage.active_users;
  const activeSchools = usage.tenants;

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
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              Enrolled across the network
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Users</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalUsers}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              Active accounts in the network
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Schools</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{activeSchools}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              Institutions in network
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Metering note */}
      <Card>
        <CardHeader>
          <CardTitle>Network Usage</CardTitle>
          <CardDescription>
            Real-time counts across all tenants{usage?.period ? ` for the current ${usage.period}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            API call, storage, and bandwidth metering is not yet available and is reported once a metering
            source is wired.
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
