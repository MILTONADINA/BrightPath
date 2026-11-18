/**
 * Scheduled Jobs Manager
 * Platform Admin - View and manage background jobs
 */

import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import ScheduleIcon from "@mui/icons-material/Schedule";
import RefreshIcon from "@mui/icons-material/Refresh";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";
import { ScheduledJobsTable } from "./ScheduledJobsTable";

interface ScheduledJob {
  id: string;
  name: string;
  description: string;
  cron: string;
  next_run_at: string;
  last_run_at?: string;
  last_status?: "success" | "failed" | "running";
  last_duration_ms?: number;
  is_enabled: boolean;
  category: "billing" | "reports" | "cleanup" | "notifications" | "sync";
}



export default function ScheduledJobsManager() {

  // Use hooks instead of inline Supabase calls
  const { data: jobs, isLoading, refetch, error } = usePlatformSettingsValue<ScheduledJob[]>("scheduled_jobs");
  const saveMutation = useSavePlatformSettingsArrayItem<ScheduledJob>();

  // No fabricated fallback. With nothing stored the tiles read Enabled 6 and
  // Failing 1 off a hard-coded array while the Total Jobs tile beside them read
  // 0 and the table below was empty — a red "Failing 1" that came from no
  // tenant's data. It was also a persistence hazard: handleToggle writes
  // `existingItems: jobsList`, so toggling once would have saved all six fakes
  // into tenant_admin_settings.
  const jobsList = jobs ?? [];

  const handleToggle = (jobId: string) => {
    const job = jobsList.find(j => j.id === jobId);
    if (job) {
      saveMutation.mutate({
        key: "scheduled_jobs",
        existingItems: jobsList,
        item: { ...job, is_enabled: !job.is_enabled },
      });
    }
  };

  const getCategoryColor = (category: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (category) {
      case "billing": return "success";
      case "reports": return "secondary";
      case "cleanup": return "warning";
      case "notifications": return "secondary";
      case "sync": return "outline";
      default: return "outline";
    }
  };

  const enabledCount = jobsList.filter(j => j.is_enabled).length || 0;
  const failedCount = jobsList.filter(j => j.last_status === "failed").length || 0;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Scheduled Jobs</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              View and manage background tasks
            </Box>
          </div>
          <Button variant="outline" onClick={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>
            <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Refresh
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Jobs</CardTitle>
              <ScheduleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{jobs?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Enabled</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{enabledCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failing</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{failedCount}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Jobs Table */}
        <ScheduledJobsTable
          jobs={jobs ?? undefined}
          onToggle={handleToggle}
          getCategoryColor={getCategoryColor}
        />
      </Box>
    </DashboardLayout>
  );
}
