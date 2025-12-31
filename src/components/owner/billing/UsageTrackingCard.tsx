import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BoltIcon from "@mui/icons-material/Bolt";
import PeopleIcon from "@mui/icons-material/People";
import StorageIcon from "@mui/icons-material/Storage";
import WarningIcon from "@mui/icons-material/Warning";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { PlanInstance } from "@/types/common";

interface UsageTrackingCardProps {
  planInstance?: PlanInstance;
}

export function UsageTrackingCard({ planInstance: _planInstance }: UsageTrackingCardProps) {
  // Mock usage data - would come from actual usage tracking
  const usageMetrics = [
    {
      name: "Active Users",
      icon: PeopleIcon,
      current: 145,
      limit: 200,
      unit: "users",
      overage: false,
    },
    {
      name: "Database Storage",
      icon: StorageIcon,
      current: 7.8,
      limit: 10,
      unit: "GB",
      overage: false,
    },
    {
      name: "API Calls",
      icon: BoltIcon,
      current: 45200,
      limit: 50000,
      unit: "calls",
      overage: false,
    },
    {
      name: "File Storage",
      icon: StorageIcon,
      current: 3.2,
      limit: 5,
      unit: "GB",
      overage: false,
    },
  ];

  const getUsagePercentage = (current: number, limit: number) => {
    return Math.min((current / limit) * 100, 100);
  };

  const getUsageStatus = (current: number, limit: number): { color: "default" | "destructive" | "secondary"; label: string } => {
    const percentage = (current / limit) * 100;
    if (percentage >= 100) return { color: "destructive", label: "Over limit" };
    if (percentage >= 80) return { color: "secondary", label: "Near limit" };
    return { color: "default", label: "Within limit" };
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Tracking</CardTitle>
        <CardDescription>
          Monitor resource consumption and overages
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {usageMetrics.map((metric) => {
          const percentage = getUsagePercentage(metric.current, metric.limit);
          const status = getUsageStatus(metric.current, metric.limit);
          const Icon = metric.icon;

          return (
            <div key={metric.name} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{metric.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {metric.current.toLocaleString()} / {metric.limit.toLocaleString()} {metric.unit}
                  </span>
                  <Badge variant={status.color} className="text-xs">
                    {status.label}
                  </Badge>
                </div>
              </div>
              <Progress value={percentage} className="h-2" />
              {percentage >= 100 && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <WarningIcon className="h-4 w-4" />
                  <span>
                    Overage charges may apply. Consider upgrading your plan.
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {/* Summary */}
        <div className="border-t pt-4 space-y-2">
          <h4 className="text-sm font-medium">Usage Summary</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Billing Cycle</p>
              <p className="font-medium">Dec 1 - Dec 31, 2024</p>
            </div>
            <div>
              <p className="text-muted-foreground">Projected Overage</p>
              <p className="font-medium text-green-600">
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(0)}
              </p>
            </div>
          </div>
        </div>

        {/* Overage Pricing */}
        <div className="bg-muted p-4 rounded-lg space-y-2">
          <h4 className="text-sm font-medium">Overage Pricing</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Additional users: KES 100 per user/month</li>
            <li>• Extra storage: KES 50 per GB/month</li>
            <li>• API calls: KES 5 per 1,000 calls</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
