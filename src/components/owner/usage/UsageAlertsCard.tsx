import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle, TrendingUp, Zap, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface UsageAlert {
  type: "warning" | "info";
  title: string;
  message: string;
  action: string;
}

export function UsageAlertsCard({ organizationId }: { organizationId: string }) {
  // Fetch real usage data to generate alerts
  const { data: alerts = [], isLoading, error } = useQuery({
    queryKey: ["organization-usage-alerts", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];

      // Get current counts
      const [studentsResult, staffResult] = await Promise.all([
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
        supabase
          .from("staff")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
      ]);

      const generatedAlerts: UsageAlert[] = [];

      // Generate alerts based on usage thresholds
      const studentCount = studentsResult.count || 0;
      const staffCount = staffResult.count || 0;

      // Default threshold (would come from plan limits in production)
      const studentLimit = 200;

      if (studentCount > studentLimit * 0.8) {
        generatedAlerts.push({
          type: "warning",
          title: "Student Limit Approaching",
          message: `You've used ${Math.round((studentCount / studentLimit) * 100)}% of your student allocation (${studentCount}/${studentLimit}).`,
          action: "Upgrade Plan",
        });
      }

      if (staffCount > 20) {
        generatedAlerts.push({
          type: "info",
          title: "Growing Team",
          message: `Your staff count (${staffCount}) is growing. Consider reviewing role assignments.`,
          action: "View Staff",
        });
      }

      return generatedAlerts;
    },
    enabled: !!organizationId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertTriangle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load alerts</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Alerts</CardTitle>
        <CardDescription>Important notifications about your usage</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No alerts at this time
          </div>
        ) : (
          alerts.map((alert, index) => (
            <Alert key={index} variant={alert.type === "warning" ? "destructive" : "default"}>
              <div className="flex items-start gap-4">
                {alert.type === "warning" ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <TrendingUp className="h-5 w-5" />
                )}
                <div className="flex-1 space-y-2">
                  <AlertTitle>{alert.title}</AlertTitle>
                  <AlertDescription>{alert.message}</AlertDescription>
                  <Button size="sm" variant="outline" className="mt-2">
                    <Zap className="mr-2 h-4 w-4" />
                    {alert.action}
                  </Button>
                </div>
              </div>
            </Alert>
          ))
        )}
      </CardContent>
    </Card>
  );
}

