import EventBusyIcon from "@mui/icons-material/EventBusy";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import PendingIcon from "@mui/icons-material/Pending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface LeaveRequestStatsCardsProps {
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
}

export function LeaveRequestStatsCards({ totalCount, pendingCount, approvedCount, rejectedCount }: LeaveRequestStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests</CardTitle>
          <EventBusyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
          <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pendingCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Approved</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{approvedCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Rejected</CardTitle>
          <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{rejectedCount}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
