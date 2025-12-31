import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import WarningIcon from "@mui/icons-material/Warning";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Badge } from "@/components/ui/badge";
import { getChartColor } from "@/lib/chart-colors";
import { PlanInstance } from "@/types/common";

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
    {
      status: "active",
      count: planInstances.filter((p) => p.status === "active").length,
      color: getChartColor('success'),
    },
    {
      status: "trial",
      count: planInstances.filter((p) => p.status === "trial").length,
      color: getChartColor('info'),
    },
    {
      status: "past_due",
      count: planInstances.filter((p) => p.status === "past_due").length,
      color: getChartColor('warning'),
    },
    {
      status: "cancelled",
      count: planInstances.filter((p) => p.status === "cancelled").length,
      color: getChartColor('error'),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Churn Analytics</CardTitle>
        <CardDescription>
          Monitor subscription cancellations and retention
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingDownIcon className="h-4 w-4" />
              Churn Rate
            </div>
            <div className="text-2xl font-bold">{churnRate}%</div>
            <Badge variant="outline" className="text-xs">
              Last 30 days
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <PeopleIcon className="h-4 w-4" />
              Active Subscriptions
            </div>
            <div className="text-2xl font-bold">
              {planInstances.filter((p) => p.status === "active").length}
            </div>
            <Badge variant="outline" className="text-xs">
              {totalSubscriptions} total
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <WarningIcon className="h-4 w-4" />
              At Risk
            </div>
            <div className="text-2xl font-bold">
              {planInstances.filter((p) => p.status === "past_due").length}
            </div>
            <Badge variant="destructive" className="text-xs">
              Past due
            </Badge>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Monthly Churn Trend</h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={monthlyChurnData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="churn"
                stroke={getChartColor('error')}
                strokeWidth={2}
                name="Churn %"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Cancellation Reasons</h4>
          <div className="flex items-center gap-4">
            <ResponsiveContainer width="40%" height={150}>
              <PieChart>
                <Pie
                  data={churnReasons}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={60}
                  dataKey="value"
                >
                  {churnReasons.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-2">
              {churnReasons.map((reason) => (
                <div key={reason.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: reason.color }}
                    />
                    <span className="text-sm">{reason.name}</span>
                  </div>
                  <span className="text-sm font-medium">{reason.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-medium">Subscription Status</h4>
          <div className="space-y-2">
            {statusData.map((status) => (
              <div key={status.status} className="flex items-center gap-3">
                <div className="w-24 text-sm capitalize">{status.status}</div>
                <div className="flex-1">
                  <div className="h-6 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${(status.count / totalSubscriptions) * 100}%`,
                        backgroundColor: status.color,
                      }}
                    />
                  </div>
                </div>
                <div className="w-12 text-sm text-right">{status.count}</div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
