import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Users, FileText, Database, Activity } from "lucide-react";

type UsageMetric = {
  label: string;
  current: number;
  limit: number;
  unit: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function UsageMetricsCard({ organizationId }: { organizationId: string }) {
  // Mock data - would come from actual usage tracking
  const metrics: UsageMetric[] = [
    {
      label: "Active Students",
      current: 450,
      limit: 500,
      unit: "students",
      icon: Users,
    },
    {
      label: "Staff Members",
      current: 35,
      limit: 50,
      unit: "staff",
      icon: Users,
    },
    {
      label: "Storage Used",
      current: 2.5,
      limit: 10,
      unit: "GB",
      icon: Database,
    },
    {
      label: "Monthly Transactions",
      current: 1200,
      limit: 2000,
      unit: "transactions",
      icon: Activity,
    },
  ];

  type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

  const getUsageStatus = (current: number, limit: number): { color: BadgeVariant; status: string } => {
    const percentage = (current / limit) * 100;
    if (percentage >= 90) return { color: "destructive", status: "Critical" };
    if (percentage >= 75) return { color: "secondary", status: "Warning" };
    return { color: "default", status: "Normal" };
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Metrics</CardTitle>
        <CardDescription>Current usage against plan limits</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {metrics.map((metric, index) => {
          const percentage = (metric.current / metric.limit) * 100;
          const status = getUsageStatus(metric.current, metric.limit);
          const Icon = metric.icon;

          return (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{metric.label}</span>
                </div>
                <Badge variant={status.color}>{status.status}</Badge>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {metric.current} / {metric.limit} {metric.unit}
                  </span>
                  <span className="font-medium">{percentage.toFixed(0)}%</span>
                </div>
                <Progress value={percentage} className="h-2" />
              </div>

              {percentage >= 75 && (
                <p className="text-xs text-muted-foreground">
                  {percentage >= 90
                    ? "⚠️ Approaching limit - consider upgrading"
                    : "Approaching usage limit"}
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
