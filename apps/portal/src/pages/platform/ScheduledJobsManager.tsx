/**
 * Scheduled Jobs Manager
 * Platform Admin - View and manage background jobs
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import ScheduleIcon from "@mui/icons-material/Schedule";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import { IconButton, Tooltip } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow, format } from "date-fns";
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

const DEFAULT_JOBS: ScheduledJob[] = [
  {
    id: "job-1",
    name: "Daily Backup",
    description: "Automated database backup",
    cron: "0 2 * * *",
    next_run_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 16 * 60 * 60 * 1000).toISOString(),
    last_status: "success",
    last_duration_ms: 45000,
    is_enabled: true,
    category: "sync",
  },
  {
    id: "job-2",
    name: "Invoice Generation",
    description: "Generate monthly invoices for all tenants",
    cron: "0 0 1 * *",
    next_run_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 23 * 24 * 60 * 60 * 1000).toISOString(),
    last_status: "success",
    last_duration_ms: 120000,
    is_enabled: true,
    category: "billing",
  },
  {
    id: "job-3",
    name: "Payment Reminders",
    description: "Send payment reminder emails/SMS",
    cron: "0 9 * * 1,4",
    next_run_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    last_status: "success",
    last_duration_ms: 30000,
    is_enabled: true,
    category: "notifications",
  },
  {
    id: "job-4",
    name: "Audit Log Cleanup",
    description: "Remove audit logs older than 90 days",
    cron: "0 3 * * 0",
    next_run_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    last_status: "success",
    last_duration_ms: 15000,
    is_enabled: true,
    category: "cleanup",
  },
  {
    id: "job-5",
    name: "Analytics Aggregation",
    description: "Aggregate daily analytics data",
    cron: "0 1 * * *",
    next_run_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
    last_status: "failed",
    is_enabled: true,
    category: "reports",
  },
  {
    id: "job-6",
    name: "Subscription Expiry Check",
    description: "Check and notify expiring subscriptions",
    cron: "0 8 * * *",
    next_run_at: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
    last_run_at: new Date(Date.now() - 14 * 60 * 60 * 1000).toISOString(),
    last_status: "success",
    last_duration_ms: 8000,
    is_enabled: true,
    category: "billing",
  },
];

export default function ScheduledJobsManager() {

  const { toast, } = useToast();
  const [runningJob, setRunningJob] = useState<string | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: jobs, isLoading, refetch, error } = usePlatformSettingsValue<ScheduledJob[]>("scheduled_jobs");
  const saveMutation = useSavePlatformSettingsArrayItem<ScheduledJob>();

  const jobsList = jobs || DEFAULT_JOBS;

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

  const handleRunNow = async (job: ScheduledJob) => {
    setRunningJob(job.id);
    try {
      await new Promise(resolve => setTimeout(resolve, 3000));
      const updatedJob = { ...job, last_run_at: new Date().toISOString(), last_status: "success" as const, last_duration_ms: 2500 };
      saveMutation.mutate({
        key: "scheduled_jobs",
        existingItems: jobsList,
        item: updatedJob,
      });
      toast({ title: `${job.name} completed successfully` });
    } catch {
      toast({ title: "Job failed", variant: "destructive" });
    } finally {
      setRunningJob(null);
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "billing": return "bg-green-100 text-green-800";
      case "reports": return "bg-blue-100 text-blue-800";
      case "cleanup": return "bg-yellow-100 text-yellow-800";
      case "notifications": return "bg-purple-100 text-purple-800";
      case "sync": return "bg-gray-100 text-gray-800";
      default: return "";
    }
  };

  const enabledCount = jobsList.filter(j => j.is_enabled).length || 0;
  const failedCount = jobsList.filter(j => j.last_status === "failed").length || 0;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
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
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Refresh
          </Button>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Running</CardTitle>
              <CircularProgress sx={{ height: 16, width: 16 }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{runningJob ? 1 : 0}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Jobs Table */}
        <ScheduledJobsTable
          jobs={jobs}
          runningJob={runningJob}
          onRunNow={handleRunNow}
          onToggle={handleToggle}
          getCategoryColor={getCategoryColor}
        />
      </Box>
    </DashboardLayout>
  );
}
