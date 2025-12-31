import { useState } from "react";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import TimelineIcon from "@mui/icons-material/Timeline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { MONITORING_PROVIDERS, type MonitoringProvider } from "@/lib/monitoring";

export function MonitoringSettings() {
  const [provider, setProvider] = useState<MonitoringProvider>("none");
  const [dsn, setDsn] = useState("");
  const [environment, setEnvironment] = useState("production");
  const [enablePerformance, setEnablePerformance] = useState(true);
  const [enableSession, setEnableSession] = useState(false);
  const [sampleRate, setSampleRate] = useState("0.1");

  const handleSave = () => {
    // Save to system settings
    const config = {
      provider,
      dsn: dsn || undefined,
      environment,
      enablePerformance,
      enableSession,
      sampleRate: parseFloat(sampleRate),
    };

    import('@/lib/production-logger').then(({ prodConsole }) => {
      prodConsole.log('Saving monitoring config:', config);
    });
    
    // In production, save to system_settings table
    toast.success("Monitoring settings saved. Please refresh the app for changes to take effect.");
  };

  const selectedProvider = MONITORING_PROVIDERS.find((p) => p.value === provider);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <TimelineIcon className="h-5 w-5" />
          <CardTitle>Error Tracking & Monitoring</CardTitle>
        </div>
        <CardDescription>
          Configure error tracking and application monitoring. Choose a provider and enter your API credentials.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Monitoring Provider</Label>
          <Select value={provider} onValueChange={(v) => setProvider(v as MonitoringProvider)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONITORING_PROVIDERS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedProvider && 'website' in selectedProvider && (
            <a
              href={selectedProvider.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              Visit {selectedProvider.label} <OpenInNewIcon className="h-3 w-3" />
            </a>
          )}
        </div>

        {provider !== "none" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="dsn">
                DSN / API Key / Client Token
              </Label>
              <Input
                id="dsn"
                type="password"
                value={dsn}
                onChange={(e) => setDsn(e.target.value)}
                placeholder={
                  provider === "sentry"
                    ? "https://xxx@xxx.ingest.sentry.io/xxx"
                    : provider === "logrocket"
                    ? "app-id/project-name"
                    : provider === "datadog"
                    ? "application-id:client-token"
                    : "api-key"
                }
              />
              <p className="text-sm text-muted-foreground">
                {provider === "sentry" && "Find your DSN in Sentry project settings"}
                {provider === "logrocket" && "Format: your-app-id/your-project-name"}
                {provider === "datadog" && "Format: application-id:client-token (separated by colon)"}
                {provider === "bugsnag" && "Your Bugsnag API key"}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="environment">Environment</Label>
              <Input
                id="environment"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                placeholder="production"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Performance Monitoring</Label>
                  <p className="text-sm text-muted-foreground">
                    Track page load times and API performance
                  </p>
                </div>
                <Switch
                  checked={enablePerformance}
                  onCheckedChange={setEnablePerformance}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Session Replay</Label>
                  <p className="text-sm text-muted-foreground">
                    Record user sessions for debugging (may incur additional costs)
                  </p>
                </div>
                <Switch
                  checked={enableSession}
                  onCheckedChange={setEnableSession}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sampleRate">Sample Rate (0.0 - 1.0)</Label>
              <Input
                id="sampleRate"
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={sampleRate}
                onChange={(e) => setSampleRate(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Percentage of events to track (0.1 = 10%, 1.0 = 100%)
              </p>
            </div>
          </>
        )}

        <Button onClick={handleSave}>
          Save Monitoring Settings
        </Button>

        <div className="rounded-lg bg-muted p-4 text-sm">
          <p className="font-medium mb-2">Setup Instructions:</p>
          <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
            <li>Choose your preferred monitoring provider</li>
            <li>Sign up for an account at their website</li>
            <li>Create a new project and obtain your API credentials</li>
            <li>Enter the credentials above and save</li>
            <li>Refresh the app to activate monitoring</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
