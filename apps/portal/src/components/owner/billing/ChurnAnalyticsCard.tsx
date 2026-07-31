import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import type { OwnerPlanInstance } from "@/lib/api/owner";
import { Box } from "@mui/material";

interface ChurnAnalyticsCardProps {
  planInstances?: Array<Pick<OwnerPlanInstance, "id" | "status">>;
}

export function ChurnAnalyticsCard({ planInstances = [] }: ChurnAnalyticsCardProps) {
  const totalSubscriptions = planInstances.length;
  const cancelledSubscriptions = planInstances.filter(
    (p) => p.status === "cancelled"
  ).length;
  const cancelledShare = totalSubscriptions > 0
    ? ((cancelledSubscriptions / totalSubscriptions) * 100).toFixed(1)
    : "0.0";

  const statusData = [
    { status: "active", count: planInstances.filter((p) => p.status === "active").length, color: "success.main" },
    { status: "trial", count: planInstances.filter((p) => p.status === "trial").length, color: "info.main" },
    { status: "past_due", count: planInstances.filter((p) => p.status === "past_due").length, color: "warning.main" },
    { status: "cancelled", count: cancelledSubscriptions, color: "error.main" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Subscription Status</CardTitle>
        <CardDescription>
          Current status of the plan instances returned by billing
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <TrendingDownIcon sx={{ height: 16, width: 16 }} />
              Cancelled share
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{cancelledShare}%</Box>
            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
              Current loaded plans
            </Badge>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <PeopleIcon sx={{ height: 16, width: 16 }} />
              Active Subscriptions
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {planInstances.filter((p) => p.status === "active").length}
            </Box>
            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
              {totalSubscriptions} total
            </Badge>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              At Risk
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {planInstances.filter((p) => p.status === "past_due").length}
            </Box>
            <Badge variant="destructive" sx={{ fontSize: '0.75rem' }}>
              Past due
            </Badge>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subscription Status</Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {statusData.map((status) => (
              <Box key={status.status} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ width: 96, fontSize: '0.875rem', textTransform: 'capitalize' }}>{status.status}</Box>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ height: 24, bgcolor: 'grey.100', borderRadius: '50px', overflow: 'hidden' }}>
                    <Box sx={{ height: '100%', width: `${totalSubscriptions > 0 ? (status.count / totalSubscriptions) * 100 : 0}%`, bgcolor: status.color }} />
                  </Box>
                </Box>
                <Box sx={{ width: 48, fontSize: '0.875rem', textAlign: 'right' }}>{status.count}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
