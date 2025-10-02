import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";

export function UsageTab() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Usage & Alerts</CardTitle>
            <CardDescription>Monitor customer usage and set thresholds</CardDescription>
          </div>
          <Activity className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent>
        <div className="text-center py-12 text-muted-foreground">
          <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg mb-2">Usage tracking coming soon</p>
          <p className="text-sm">Seats, SMS/WhatsApp, storage, and API call monitoring</p>
        </div>
      </CardContent>
    </Card>
  );
}
