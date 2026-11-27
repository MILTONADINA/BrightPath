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

import Box from "@mui/material/Box";

export default function UsageTrackingPage() {

  const { currentUsage, isLoading, error, refetch } = useUsageTracking();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // Error state
  if (error || !currentUsage) {
    return (
      <ErrorState
        error={error || new Error('Usage metrics unavailable')}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void refetch()}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Usage Tracking" description="Monitor system usage metrics" />

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(6, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Seats Used</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{currentUsage.seats_used === undefined ? 'Unavailable' : currentUsage.seats_used}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Staff</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{currentUsage.staff_count === undefined ? 'Unavailable' : currentUsage.staff_count}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Sent</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{currentUsage.sms_sent === undefined ? 'Unavailable' : currentUsage.sms_sent}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WhatsApp</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.700' }}>{currentUsage.whatsapp_sent === undefined ? 'Unavailable' : currentUsage.whatsapp_sent}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Storage</CardTitle>
            <StorageIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{currentUsage.storage_gb === undefined ? 'Unavailable' : `${currentUsage.storage_gb.toFixed(2)} GB`}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>API Calls</CardTitle>
            <BarChartIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{currentUsage.api_calls == null ? 'Not tracked' : currentUsage.api_calls}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Usage Summary</CardTitle><CardDescription>Current period metrics</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Active Students (Seats)</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.seats_used === undefined ? 'Unavailable' : currentUsage.seats_used}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Staff Users</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.staff_count === undefined ? 'Unavailable' : currentUsage.staff_count}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>SMS Messages Month to date</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.sms_sent === undefined ? 'Unavailable' : currentUsage.sms_sent}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>WhatsApp Messages Month to date</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.whatsapp_sent === undefined ? 'Unavailable' : currentUsage.whatsapp_sent}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}><Box component="span" sx={{ color: 'text.secondary' }}>Storage Used</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.storage_gb === undefined ? 'Unavailable' : `${currentUsage.storage_gb.toFixed(2)} GB`}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}><Box component="span" sx={{ color: 'text.secondary' }}>API Calls Today</Box><Box component="span" sx={{ fontWeight: 500 }}>{currentUsage.api_calls == null ? 'Not tracked' : currentUsage.api_calls}</Box></Box>
        </CardContent>
      </Card>
    </Box>
  );
}
