import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import WarningIcon from "@mui/icons-material/Warning";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Badge } from "@/components/ui/badge";
import { getChartColor } from "@/lib/chart-colors";
import { PlanInstance } from "@/types/common";
import { Box } from "@mui/material";

interface ChurnAnalyticsCardProps {
  planInstances?: PlanInstance[];
}

export function ChurnAnalyticsCard({ planInstances = [] }: ChurnAnalyticsCardProps) {
  const totalSubscriptions = planInstances.length;
  const cancelledSubscriptions = planInstances.filter(
    (p) => p.status === "cancelled"
  ).length;
  const churnRate = totalSubscriptions > 0
    ? ((cancelledSubscriptions / totalSubscriptions) * 100).toFixed(1)
    : "0.0";

  const monthlyChurnData = [
    { month: "Jan", churn: 5.2, retained: 94.8 },
    { month: "Feb", churn: 4.8, retained: 95.2 },
    { month: "Mar", churn: 6.1, retained: 93.9 },
    { month: "Apr", churn: 5.5, retained: 94.5 },
    { month: "May", churn: 4.2, retained: 95.8 },
    { month: "Jun", churn: 3.8, retained: 96.2 },
  ];

  const churnReasons = [
    { name: "Price", value: 35, color: getChartColor('error') },
    { name: "Features", value: 25, color: getChartColor('warning') },
    { name: "Support", value: 15, color: getChartColor('skyBlue') },
    { name: "Competition", value: 15, color: getChartColor('info') },
    { name: "Other", value: 10, color: getChartColor('neutral') },
  ];

  const statusData = [
    { status: "active", count: planInstances.filter((p) => p.status === "active").length, color: getChartColor('success') },
    { status: "trial", count: planInstances.filter((p) => p.status === "trial").length, color: getChartColor('info') },
    { status: "past_due", count: planInstances.filter((p) => p.status === "past_due").length, color: getChartColor('warning') },
    { status: "cancelled", count: planInstances.filter((p) => p.status === "cancelled").length, color: getChartColor('error') },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Churn Analytics</CardTitle>
        <CardDescription>
          Monitor subscription cancellations and retention
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <TrendingDownIcon sx={{ height: 16, width: 16 }} />
              Churn Rate
            </Box>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{churnRate}%</Box>
            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
              Last 30 days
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
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Monthly Churn Trend</Box>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={monthlyChurnData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="churn" stroke={getChartColor('error')} strokeWidth={2} name="Churn %" />
            </LineChart>
          </ResponsiveContainer>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Cancellation Reasons</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <ResponsiveContainer width="40%" height={150}>
              <PieChart>
                <Pie data={churnReasons} cx="50%" cy="50%" innerRadius={40} outerRadius={60} dataKey="value">
                  {churnReasons.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {churnReasons.map((reason) => (
                <Box key={reason.name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ height: 12, width: 12, borderRadius: '50%' }} style={{ backgroundColor: reason.color }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{reason.name}</Box>
                  </Box>
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{reason.value}%</Box>
                </Box>
              ))}
            </Box>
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
                    <Box sx={{ height: '100%' }} style={{ width: `${(status.count / totalSubscriptions) * 100}%`, backgroundColor: status.color }} />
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
