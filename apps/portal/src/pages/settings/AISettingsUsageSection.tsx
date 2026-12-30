/**
 * AI Settings - Usage Summary Section
 * Displays current usage against plan limits
 */

import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { isApproachingLimit } from "@/lib/features/usageTracking";
import Box from "@mui/material/Box";

interface UsageItem {
  featureKey: string;
  current: number;
  limit: number | null;
  percentUsed: number;
}

interface AISettingsUsageSectionProps {
  usageSummary: UsageItem[];
}

export function AISettingsUsageSection({ usageSummary }: AISettingsUsageSectionProps) {
  if (!usageSummary || usageSummary.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Usage</CardTitle>
        <CardDescription>
          Track your AI feature usage against plan limits
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {usageSummary.map((item) => {
          const isNearLimit = item.limit ? isApproachingLimit(item.current, item.limit) : false;

          return (
            <Box key={item.featureKey} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <Box component="span" sx={{ fontWeight: 500 }}>{item.featureKey}</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {item.current} / {item.limit ?? "\u221e"}
                </Box>
              </Box>
              {item.limit !== null && item.limit > 0 && (
                <>
                  <Progress value={item.percentUsed} />
                  {isNearLimit && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <WarningIcon sx={{ height: 12, width: 12 }} />
                      Approaching limit ({item.percentUsed}% used)
                    </Box>
                  )}
                </>
              )}
            </Box>
          );
        })}
      </CardContent>
    </Card>
  );
}
