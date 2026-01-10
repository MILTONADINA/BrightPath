/**
 * Usage Dashboard
 * Track system usage metrics and resource consumption
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import StorageIcon from "@mui/icons-material/Storage";
import ApiIcon from "@mui/icons-material/Api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUsageTracking } from "@/hooks/useUsageTracking";
import { useTranslation } from "react-i18next";

export default function UsageDashboard() {
  const { t } = useTranslation('pages');
  const { currentUsage, isLoading, error } = useUsageTracking();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
  // Define limits (these would typically come from subscription plan)
  const limits = {
    seats: 500,
    sms: 1000,
    whatsapp: 500,
    storage_gb: 50,
    api_calls: 10000,
  };

  const usagePercent = (current: number, limit: number) =>
    Math.min(Math.round((current / limit) * 100), 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usage Dashboard"
        description="Monitor your system usage and resource consumption"
      />

      {/* Usage Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Seats/Students */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Students</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentUsage?.seats_used?.toLocaleString() || 0}
            </div>
            <Progress
              value={usagePercent(currentUsage?.seats_used || 0, limits.seats)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {currentUsage?.seats_used || 0} of {limits.seats.toLocaleString()} seats
            </p>
          </CardContent>
        </Card>

        {/* Staff Count */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Staff Members</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentUsage?.staff_count?.toLocaleString() || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Teachers, admins, and other staff
            </p>
          </CardContent>
        </Card>

        {/* SMS Usage */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Sent (Today)</CardTitle>
            <SmsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentUsage?.sms_sent?.toLocaleString() || 0}
            </div>
            <Progress
              value={usagePercent(currentUsage?.sms_sent || 0, limits.sms)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {currentUsage?.sms_sent || 0} of {limits.sms.toLocaleString()} daily limit
            </p>
          </CardContent>
        </Card>

        {/* WhatsApp Usage */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp (Today)</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentUsage?.whatsapp_sent?.toLocaleString() || 0}
            </div>
            <Progress
              value={usagePercent(currentUsage?.whatsapp_sent || 0, limits.whatsapp)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {currentUsage?.whatsapp_sent || 0} of {limits.whatsapp.toLocaleString()} daily limit
            </p>
          </CardContent>
        </Card>

        {/* Storage */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
            <StorageIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {((currentUsage?.storage_used_mb || 0) / 1024).toFixed(1)} GB
            </div>
            <Progress
              value={usagePercent(
                (currentUsage?.storage_used_mb || 0) / 1024,
                limits.storage_gb
              )}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {((currentUsage?.storage_used_mb || 0) / 1024).toFixed(1)} of{" "}
              {limits.storage_gb} GB
            </p>
          </CardContent>
        </Card>

        {/* API Calls */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">API Calls (Today)</CardTitle>
            <ApiIcon className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentUsage?.api_calls?.toLocaleString() || 0}
            </div>
            <Progress
              value={usagePercent(currentUsage?.api_calls || 0, limits.api_calls)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {currentUsage?.api_calls || 0} of {limits.api_calls.toLocaleString()} daily limit
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Information</CardTitle>
          <CardDescription>Understanding your resource consumption</CardDescription>
        </CardHeader>
        <CardContent className="prose prose-sm dark:prose-invert">
          <p>
            This dashboard shows your current resource usage against your subscription limits.
            Usage metrics are updated periodically throughout the day.
          </p>
          <ul className="space-y-1 mt-2 text-sm text-muted-foreground">
            <li>
              <strong>Seats</strong>: Number of active students enrolled
            </li>
            <li>
              <strong>SMS/WhatsApp</strong>: Messages sent today (resets daily)
            </li>
            <li>
              <strong>Storage</strong>: Total files and media storage
            </li>
            <li>
              <strong>API Calls</strong>: External API integrations usage
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
