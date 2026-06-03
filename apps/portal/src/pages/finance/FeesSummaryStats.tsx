import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import NotificationsIcon from "@mui/icons-material/Notifications";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface FeeReminderStats {
  activeRules?: number;
  sentThisMonth?: number;
  deliveryRate?: number;
  collectionImpact?: number;
}

interface FeesSummaryStatsProps {
  stats?: FeeReminderStats | null;
}

export function FeesSummaryStats({ stats }: FeesSummaryStatsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Rules</CardTitle>
          <NotificationsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.activeRules || 0}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent This Month</CardTitle>
          <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.sentThisMonth || 0}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivery Rate</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.deliveryRate || 0}%</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Collection</CardTitle>
          <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>+{stats?.collectionImpact || 0}%</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
