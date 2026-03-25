import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BoltIcon from "@mui/icons-material/Bolt";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

export function UsageAlertsCard({ organizationId: _organizationId }: { organizationId: string }) {
  const alerts = [
    {
      type: "warning",
      title: "Storage Approaching Limit",
      message: "You've used 80% of your storage allocation. Consider upgrading or archiving old data.",
      action: "Upgrade Plan",
    },
    {
      type: "info",
      title: "High Transaction Volume",
      message: "Your monthly transactions are trending 20% higher than last month.",
      action: "View Details",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Alerts</CardTitle>
        <CardDescription>Important notifications about your usage</CardDescription>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {alerts.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            No alerts at this time
          </Box>
        ) : (
          alerts.map((alert) => (
            <Alert key={alert.title} variant={alert.type === "warning" ? "destructive" : "default"}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                {alert.type === "warning" ? (
                  <WarningIcon sx={{ height: 20, width: 20 }} />
                ) : (
                  <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                )}
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <AlertTitle>{alert.title}</AlertTitle>
                  <AlertDescription>{alert.message}</AlertDescription>
                  <Button size="sm" variant="outline" sx={{ mt: 1 }}>
                    <BoltIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {alert.action}
                  </Button>
                </Box>
              </Box>
            </Alert>
          ))
        )}
      </CardContent>
    </Card>
  );
}
