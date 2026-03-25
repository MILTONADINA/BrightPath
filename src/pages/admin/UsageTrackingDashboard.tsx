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
import Box from "@mui/material/Box";

interface UsageData { seats_used?: number; staff_count?: number; sms_sent?: number; whatsapp_sent?: number; storage_used_mb?: number; storage_gb?: number; api_calls?: number }

export default function UsageTrackingDashboard() {
  const { t } = useTranslation('pages');
  const { currentUsage, isLoading, error } = useUsageTracking();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Usage Tracking" description="View current usage metrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Seats Used</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{usage.seats_used || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active students</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Staff Count</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{usage.staff_count || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active staff</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Sent</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{usage.sms_sent || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Today</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WhatsApp</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{usage.whatsapp_sent || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Today</Box>
          </CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader><CardTitle>Storage Usage</CardTitle><CardDescription>Current storage consumption</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Used</span>
              <Box component="span" sx={{ fontWeight: 700 }}>{(usage.storage_gb || 0).toFixed(2)} GB</Box>
            </Box>
            <Progress value={Math.min((usage.storage_gb || 0) / 10 * 100, 100)} sx={{ height: 12 }} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>of 10 GB allocated</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>API Calls</CardTitle><CardDescription>API usage this period</CardDescription></CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Total Calls</span>
              <Box component="span" sx={{ fontWeight: 700 }}>{(usage.api_calls || 0).toLocaleString()}</Box>
            </Box>
            <Progress value={Math.min((usage.api_calls || 0) / 100000 * 100, 100)} sx={{ height: 12 }} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>of 100,000 limit</Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
