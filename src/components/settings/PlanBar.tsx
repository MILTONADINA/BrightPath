import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Package, Calendar, Users, MessageSquare, Database, TrendingUp } from "lucide-react";
import { useState } from "react";
import { UpgradeRequestDialog } from "./UpgradeRequestDialog";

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

  const getUsageColor = (percentage: number): string => {
    if (percentage >= 90) return "text-destructive";
    if (percentage >= 75) return "text-warning";
    return "text-success";
  };

  const getProgressColor = (percentage: number): string => {
    if (percentage >= 90) return "bg-destructive";
    if (percentage >= 75) return "bg-warning";
    return "bg-success";
  };

  return (
    <>
      <Card className="border-primary/20">
        <CardContent className="p-4">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Package className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="font-semibold">{planName}</h3>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>Renews {renewalDate}</span>
                  </div>
                </div>
              </div>
              <Button onClick={() => setShowUpgradeDialog(true)} size="sm">
                <TrendingUp className="h-4 w-4 mr-2" />
                Request Upgrade
              </Button>
            </div>

            {/* Usage Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {metrics.map((metric, index) => {
                const percentage = (metric.used / metric.limit) * 100;
                return (
                  <div key={index} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        {metric.icon}
                        <span className="font-medium">{metric.label}</span>
                      </div>
                      <Badge variant={percentage >= 90 ? "destructive" : "outline"}>
                        {percentage.toFixed(0)}%
                      </Badge>
                    </div>
                    <Progress 
                      value={percentage} 
                      className="h-2"
                    />
                    <p className={`text-xs ${getUsageColor(percentage)}`}>
                      {metric.used.toLocaleString()} / {metric.limit.toLocaleString()} {metric.unit}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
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
