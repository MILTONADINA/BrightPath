/**
 * Usage Tracking Page
 * View system usage metrics
 */

import BarChartIcon from "@mui/icons-material/BarChart";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import StorageIcon from "@mui/icons-material/Storage";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useUsageTracking } from "@/hooks/useUsageTracking";
import { useTranslation } from "react-i18next";

export default function UsageTrackingPage() {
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
  return (
    <div className="space-y-6">
      <PageHeader title="Usage Tracking" description="Monitor system usage metrics" />

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Seats Used</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{currentUsage?.seats_used || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Staff</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{currentUsage?.staff_count || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Sent</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{currentUsage?.sms_sent || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-700">{currentUsage?.whatsapp_sent || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Storage</CardTitle>
            <StorageIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{currentUsage?.storage_gb?.toFixed(2) || 0} GB</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">API Calls</CardTitle>
            <BarChartIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{currentUsage?.api_calls || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Usage Summary</CardTitle><CardDescription>Current period metrics</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Active Students (Seats)</span><span className="font-medium">{currentUsage?.seats_used || 0}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Staff Users</span><span className="font-medium">{currentUsage?.staff_count || 0}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">SMS Messages Today</span><span className="font-medium">{currentUsage?.sms_sent || 0}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">WhatsApp Messages Today</span><span className="font-medium">{currentUsage?.whatsapp_sent || 0}</span></div>
          <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Storage Used</span><span className="font-medium">{currentUsage?.storage_gb?.toFixed(2) || 0} GB</span></div>
          <div className="flex justify-between py-2"><span className="text-muted-foreground">API Calls Today</span><span className="font-medium">{currentUsage?.api_calls || 0}</span></div>
        </CardContent>
      </Card>
    </div>
  );
}
