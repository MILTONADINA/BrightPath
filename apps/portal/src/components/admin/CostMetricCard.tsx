import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Box } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";

interface MetricValues {
  current: number;
  estimated: number;
  limit: number | null;
}

interface CostMetricCardProps {
  title: string;
  icon: SvgIconComponent;
  metrics: MetricValues;
  formatValue: (value: number) => string;
  formatLimit?: (limit: number) => string;
}

function isOverLimit(current: number, limit: number | null) {
  if (!limit) return false;
  return current > limit;
}

function getUsagePercent(current: number, limit: number | null) {
  if (!limit) return 0;
  return Math.min(100, (current / limit) * 100);
}

export function CostMetricCard({
  title,
  icon: Icon,
  metrics,
  formatValue,
  formatLimit,
}: CostMetricCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Icon sx={{ height: 20, width: 20 }} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <span>Current:</span>
            <Box component="span" sx={{ fontFamily: 'monospace' }}>
              {formatValue(metrics.current)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <span>Estimated:</span>
            <Box component="span" sx={{ fontFamily: 'monospace' }}>
              {formatValue(metrics.estimated)}
            </Box>
          </Box>
          {metrics.limit && (
            <>
              <Progress
                value={getUsagePercent(metrics.estimated, metrics.limit)}
                sx={{ mt: 1 }}
              />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'text.secondary' }}>
                <span>
                  Limit: {formatLimit ? formatLimit(metrics.limit) : metrics.limit.toLocaleString()}
                </span>
                {isOverLimit(metrics.estimated, metrics.limit) && (
                  <Badge variant="destructive">Over Limit</Badge>
                )}
              </Box>
            </>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
