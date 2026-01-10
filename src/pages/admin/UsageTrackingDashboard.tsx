/**
 * Usage Tracking Dashboard
 * View current usage metrics for tenant
 */

import DataUsageIcon from "@mui/icons-material/DataUsage";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import SmsIcon from "@mui/icons-material/Sms";
import StorageIcon from "@mui/icons-material/Storage";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUsageTracking } from "@/hooks/useUsageTracking";
import { useTranslation } from "react-i18next";

interface UsageData { seats_used?: number; staff_count?: number; sms_sent?: number; whatsapp_sent?: number; storage_used_mb?: number; storage_gb?: number; api_calls?: number }

export default function UsageTrackingDashboard() {
  const { t } = useTranslation('pages');
  const { currentUsage, isLoading, error } = useUsageTracking();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const usage = (currentUsage || {}) as UsageData;

  return (
    <div className="space-y-6">
      <PageHeader title="Usage Tracking" description="View current usage metrics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Seats Used</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usage.seats_used || 0}</div>
            <p className="text-xs text-muted-foreground">Active students</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Staff Count</CardTitle>
            <PeopleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{usage.staff_count || 0}</div>
            <p className="text-xs text-muted-foreground">Active staff</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Sent</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{usage.sms_sent || 0}</div>
            <p className="text-xs text-muted-foreground">Today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp</CardTitle>
            <SmsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{usage.whatsapp_sent || 0}</div>
            <p className="text-xs text-muted-foreground">Today</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Storage Usage</CardTitle><CardDescription>Current storage consumption</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span>Used</span>
              <span className="font-bold">{(usage.storage_gb || 0).toFixed(2)} GB</span>
            </div>
            <Progress value={Math.min((usage.storage_gb || 0) / 10 * 100, 100)} className="h-3" />
            <p className="text-xs text-muted-foreground">of 10 GB allocated</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>API Calls</CardTitle><CardDescription>API usage this period</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span>Total Calls</span>
              <span className="font-bold">{(usage.api_calls || 0).toLocaleString()}</span>
            </div>
            <Progress value={Math.min((usage.api_calls || 0) / 100000 * 100, 100)} className="h-3" />
            <p className="text-xs text-muted-foreground">of 100,000 limit</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
