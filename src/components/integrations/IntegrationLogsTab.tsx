import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, ArrowRight, ArrowLeft } from "lucide-react";

export function IntegrationLogsTab() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Integration Logs</CardTitle>
          <CardDescription>
            View API calls and integration activity
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No integration logs</p>
            <p className="text-sm">Logs will appear here when integrations are active</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
