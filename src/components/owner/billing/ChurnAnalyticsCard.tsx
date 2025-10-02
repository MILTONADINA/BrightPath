import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, TrendingDown, Users, DollarSign } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";

type PlanInstance = any;

export function ChurnAnalyticsCard({ planInstances }: { planInstances: PlanInstance[] }) {
  const churnMetrics = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    // Active subscriptions
    const activeCount = planInstances.filter(p => p.status === 'active').length;
    
    // Cancelled in last 30 days
    const recentCancelled = planInstances.filter(p => 
      p.status === 'cancelled' && 
      p.end_date && 
      new Date(p.end_date) >= thirtyDaysAgo
    );

    // Cancelled in previous 30 days (30-60 days ago)
    const previousCancelled = planInstances.filter(p => 
      p.status === 'cancelled' && 
      p.end_date && 
      new Date(p.end_date) >= sixtyDaysAgo &&
      new Date(p.end_date) < thirtyDaysAgo
    );

    // Calculate churn rate
    const totalAtStartOfPeriod = activeCount + recentCancelled.length;
    const churnRate = totalAtStartOfPeriod > 0 
      ? (recentCancelled.length / totalAtStartOfPeriod) * 100 
      : 0;

    // Calculate previous period churn rate for comparison
    const previousTotalAtStart = activeCount + recentCancelled.length + previousCancelled.length;
    const previousChurnRate = previousTotalAtStart > 0
      ? (previousCancelled.length / previousTotalAtStart) * 100
      : 0;

    // Lost MRR
    const lostMRR = recentCancelled.reduce((sum, p) => sum + (p.monthly_price || 0), 0);

    // At-risk subscriptions (trial ending soon, overdue payments)
    const atRisk = planInstances.filter(p => {
      if (p.status === 'trial') {
        const endDate = new Date(p.effective_date);
        endDate.setDate(endDate.getDate() + 30); // Assuming 30-day trial
        const daysUntilEnd = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysUntilEnd <= 7 && daysUntilEnd > 0;
      }
      return false;
    });

    const churnTrend = churnRate > previousChurnRate ? 'increasing' : 
                       churnRate < previousChurnRate ? 'decreasing' : 'stable';

    return {
      churnRate,
      previousChurnRate,
      churnTrend,
      cancelledCount: recentCancelled.length,
      lostMRR,
      atRiskCount: atRisk.length,
      atRiskSubscriptions: atRisk,
    };
  }, [planInstances]);

  const getRiskLevel = () => {
    if (churnMetrics.churnRate > 10) return { level: 'High', variant: 'destructive' as const };
    if (churnMetrics.churnRate > 5) return { level: 'Medium', variant: 'secondary' as const };
    return { level: 'Low', variant: 'default' as const };
  };

  const riskLevel = getRiskLevel();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Churn Analytics</CardTitle>
            <CardDescription>Customer retention and at-risk analysis</CardDescription>
          </div>
          <AlertTriangle className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingDown className="h-4 w-4" />
              Churn Rate (30d)
            </div>
            <div className="text-2xl font-bold">
              {churnMetrics.churnRate.toFixed(1)}%
            </div>
            <Badge variant={riskLevel.variant} className="text-xs">
              {riskLevel.level} Risk
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              Cancelled
            </div>
            <div className="text-2xl font-bold">
              {churnMetrics.cancelledCount}
            </div>
            <div className="text-xs text-muted-foreground">
              {churnMetrics.churnTrend === 'increasing' && '↑ Increasing'}
              {churnMetrics.churnTrend === 'decreasing' && '↓ Decreasing'}
              {churnMetrics.churnTrend === 'stable' && '→ Stable'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DollarSign className="h-4 w-4" />
              Lost MRR
            </div>
            <div className="text-2xl font-bold">
              KES {churnMetrics.lostMRR.toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground">
              Last 30 days
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
              At Risk
            </div>
            <div className="text-2xl font-bold">
              {churnMetrics.atRiskCount}
            </div>
            <div className="text-xs text-muted-foreground">
              Require attention
            </div>
          </div>
        </div>

        {churnMetrics.atRiskSubscriptions.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium">At-Risk Subscriptions</div>
            <div className="space-y-2">
              {churnMetrics.atRiskSubscriptions.map((sub: any) => (
                <div 
                  key={sub.id} 
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex-1">
                    <div className="font-medium text-sm">
                      {sub.tenant_id ? 'Tenant' : 'Organization'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Status: {sub.status}
                    </div>
                  </div>
                  <Badge variant="secondary">
                    Trial Ending Soon
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t">
          <div className="text-sm font-medium mb-2">Retention Tips</div>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Reach out to at-risk customers proactively</li>
            <li>Offer incentives for annual subscriptions</li>
            <li>Gather feedback from cancelled customers</li>
            <li>Monitor usage patterns for early warning signs</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
