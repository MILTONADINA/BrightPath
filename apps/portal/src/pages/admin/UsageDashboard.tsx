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
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { resolveUsagePlanLimit, usagePlanPercentage } from "@/lib/usage-plan-limits";

import Box from "@mui/material/Box";

export default function UsageDashboard() {

  const { currentUsage, isLoading, error } = useUsageTracking();
  const { effectiveParameters, isLoading: planLoading } = usePlanFeatures();

  if (isLoading || planLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
  // INV-TRUTH-002 / INV-VERIFY-013: limits come from this tenant's persisted
  // entitlement rows under the backend's canonical counter keys. Missing
  // limits stay unknown instead of becoming fixtures.
  const limits = {
    seats: resolveUsagePlanLimit(effectiveParameters.max_students),
    sms: resolveUsagePlanLimit(effectiveParameters.sms_messages),
    whatsapp: resolveUsagePlanLimit(effectiveParameters.whatsapp_messages),
    storage_gb: resolveUsagePlanLimit(effectiveParameters.storage_gb),
    api_calls: resolveUsagePlanLimit(effectiveParameters.api_calls),
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Usage Dashboard"
        description="Monitor your system usage and resource consumption"
      />

      {/* Usage Cards */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {/* Seats/Students */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {currentUsage?.seats_used?.toLocaleString() || 0}
            </Box>
            {limits.seats !== null && <Progress value={usagePlanPercentage(currentUsage?.seats_used || 0, limits.seats)} sx={{ mt: 1 }} />}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {currentUsage?.seats_used || 0} of {limits.seats === null ? "—" : limits.seats.toLocaleString()} seats
            </Box>
          </CardContent>
        </Card>

        {/* Staff Count */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Staff Members</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {currentUsage?.staff_count?.toLocaleString() || 0}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Teachers, admins, and other staff
            </Box>
          </CardContent>
        </Card>

        {/* SMS Usage */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Sent (Today)</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {currentUsage?.sms_sent?.toLocaleString() || 0}
            </Box>
            {limits.sms !== null && <Progress value={usagePlanPercentage(currentUsage?.sms_sent || 0, limits.sms)} sx={{ mt: 1 }} />}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {currentUsage?.sms_sent || 0} of {limits.sms === null ? "—" : limits.sms.toLocaleString()} daily limit
            </Box>
          </CardContent>
        </Card>

        {/* WhatsApp Usage */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WhatsApp (Today)</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: '#10b981' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {currentUsage?.whatsapp_sent?.toLocaleString() || 0}
            </Box>
            {limits.whatsapp !== null && <Progress value={usagePlanPercentage(currentUsage?.whatsapp_sent || 0, limits.whatsapp)} sx={{ mt: 1 }} />}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {currentUsage?.whatsapp_sent || 0} of {limits.whatsapp === null ? "—" : limits.whatsapp.toLocaleString()} daily limit
            </Box>
          </CardContent>
        </Card>

        {/* Storage */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Storage Used</CardTitle>
            <StorageIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {(currentUsage?.storage_gb || 0).toFixed(1)} GB
            </Box>
            {limits.storage_gb !== null && <Progress value={usagePlanPercentage(currentUsage?.storage_gb || 0, limits.storage_gb)} sx={{ mt: 1 }} />}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {(currentUsage?.storage_gb || 0).toFixed(1)} of{" "}
              {limits.storage_gb === null ? "—" : limits.storage_gb} GB
            </Box>
          </CardContent>
        </Card>

        {/* API Calls */}
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>API Calls (Today)</CardTitle>
            <ApiIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {currentUsage?.api_calls == null ? "Not tracked" : currentUsage.api_calls.toLocaleString()}
            </Box>
            {currentUsage?.api_calls != null && limits.api_calls !== null && (
              <Progress value={usagePlanPercentage(currentUsage.api_calls, limits.api_calls)} sx={{ mt: 1 }} />
            )}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {currentUsage?.api_calls == null ? "Not tracked" : currentUsage.api_calls.toLocaleString()} of {limits.api_calls === null ? "—" : limits.api_calls.toLocaleString()} daily limit
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Information</CardTitle>
          <CardDescription>Understanding your resource consumption</CardDescription>
        </CardHeader>
        <CardContent sx={{ fontSize: '0.875rem' }}>
          <p>
            This dashboard shows your current resource usage against your subscription limits.
            Usage metrics are updated periodically throughout the day.
          </p>
          <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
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
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
