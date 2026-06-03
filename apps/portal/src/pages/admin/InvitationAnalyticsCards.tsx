import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface InvitationAnalytics {
  total: number;
  pending: number;
  accepted: number;
  expired: number;
  cancelled: number;
}

interface InvitationAnalyticsCardsProps {
  analytics: InvitationAnalytics;
}

export function InvitationAnalyticsCards({ analytics }: InvitationAnalyticsCardsProps) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Invitations</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.total}</Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Pending</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.pending}</Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Accepted</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.accepted}</Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Expired/Cancelled</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{analytics.expired + analytics.cancelled}</Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
