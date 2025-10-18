import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Flag, Shield } from "lucide-react";

const PlatformFeatureFlags = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Feature Flags</h1>
        <p className="text-muted-foreground">
          Global feature rollout control across platform
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flag className="h-5 w-5" />
            Platform Features
          </CardTitle>
          <CardDescription>Control feature availability across all tenants</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="ai-grading">AI-Powered Grade Analysis</Label>
              <p className="text-sm text-muted-foreground">Beta feature for grade insights</p>
            </div>
            <Switch id="ai-grading" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="advanced-reporting">Advanced Reporting</Label>
              <p className="text-sm text-muted-foreground">Enhanced analytics dashboard</p>
            </div>
            <Switch id="advanced-reporting" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="bulk-sms">Bulk SMS Gateway</Label>
              <p className="text-sm text-muted-foreground">Enable SMS communication</p>
            </div>
            <Switch id="bulk-sms" defaultChecked />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PlatformFeatureFlags;
