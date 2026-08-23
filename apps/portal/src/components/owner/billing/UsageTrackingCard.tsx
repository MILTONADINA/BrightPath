import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BoltIcon from "@mui/icons-material/Bolt";
import PeopleIcon from "@mui/icons-material/People";
import StorageIcon from "@mui/icons-material/Storage";
import WarningIcon from "@mui/icons-material/Warning";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { PlanInstance } from "@/types/common";
import { Box } from "@mui/material";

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
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {usageMetrics.map((metric) => {
          const percentage = getUsagePercentage(metric.current, metric.limit);
          const status = getUsageStatus(metric.current, metric.limit);
          const Icon = metric.icon;

          return (
            <Box key={metric.name} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ fontWeight: 500 }}>{metric.name}</Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {metric.current.toLocaleString()} / {metric.limit.toLocaleString()} {metric.unit}
                  </Box>
                  <Badge variant={status.color} sx={{ fontSize: '0.75rem' }}>
                    {status.label}
                  </Badge>
                </Box>
              </Box>
              <Progress value={percentage} sx={{ height: 8 }} />
              {percentage >= 100 && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'error.main' }}>
                  <WarningIcon sx={{ height: 16, width: 16 }} />
                  <span>
                    Overage charges may apply. Consider upgrading your plan.
                  </span>
                </Box>
              )}
            </Box>
          );
        })}

        {/* Summary */}
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Usage Summary</Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, fontSize: '0.875rem' }}>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Billing Cycle</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>Dec 1 - Dec 31, 2024</Box>
            </div>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Projected Overage</Box>
              <Box component="p" sx={{ fontWeight: 500, color: 'success.main' }}>
                0
              </Box>
            </div>
          </Box>
        </Box>

        {/* Overage Pricing */}
        <Box sx={{ bgcolor: 'grey.100', p: 2, borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overage Pricing</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Currency unavailable for these mock estimates.
          </Box>
          <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <li>• Additional users: 100 per user/month</li>
            <li>• Extra storage: 50 per GB/month</li>
            <li>• API calls: 5 per 1,000 calls</li>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
