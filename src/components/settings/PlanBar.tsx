import { Card, CardContent } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import InventoryIcon from "@mui/icons-material/Inventory";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { UpgradeRequestDialog } from "./UpgradeRequestDialog";
import { Box } from "@mui/material";

interface UsageMetric {
  label: string;
  used: number;
  limit: number;
  unit: string;
  icon: React.ReactNode;
}

interface PlanBarProps {
  planName: string;
  renewalDate: string;
  metrics: UsageMetric[];
}

export function PlanBar({ planName, renewalDate, metrics }: PlanBarProps) {
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);

  return (
    <>
      {/* TODO: border-primary/20 - alpha border color, approximated */}
      <Card sx={{ borderColor: 'primary.light', border: 1 }}>
        <CardContent sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <InventoryIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <div>
                  <Box component="h3" sx={{ fontWeight: 600 }}>{planName}</Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                    <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                    <span>Renews {renewalDate}</span>
                  </Box>
                </div>
              </Box>
              <Button onClick={() => setShowUpgradeDialog(true)} size="sm">
                <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Request Upgrade
              </Button>
            </Box>

            {/* Usage Metrics */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, gap: 2 }}>
              {metrics.map((metric) => {
                const percentage = (metric.used / metric.limit) * 100;
                return (
                  <Box key={metric.label} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {metric.icon}
                        <Box component="span" sx={{ fontWeight: 500 }}>{metric.label}</Box>
                      </Box>
                      <Badge variant={percentage >= 90 ? "destructive" : "outline"}>
                        {percentage.toFixed(0)}%
                      </Badge>
                    </Box>
                    <Progress 
                      value={percentage} 
                      sx={{ height: 8 }}
                    />
                    <Box component="p" sx={{ fontSize: '0.75rem', color: percentage >= 90 ? 'error.main' : percentage >= 75 ? 'warning.main' : 'success.main' }}>
                      {metric.used.toLocaleString()} / {metric.limit.toLocaleString()} {metric.unit}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </CardContent>
      </Card>

      <UpgradeRequestDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        currentPlan={null}
      />
    </>
  );
}
