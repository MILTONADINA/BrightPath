import { Badge } from "@/components/ui/badge";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoIcon from "@mui/icons-material/Info";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSecurityEvents } from "@/hooks/useSecurityEvents";
import { formatDistanceToNow } from "date-fns";

export function SecurityEventsList() {
  const { events, isLoading, resolveEvent } = useSecurityEvents({ resolved: false });

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <WarningIcon className="h-4 w-4 text-destructive" />;
      case "warning":
        return <WarningIcon className="h-4 w-4 text-warning" />;
      default:
        return <InfoIcon className="h-4 w-4 text-info" />;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>;
      case "warning":
        return <Badge className="bg-warning">Warning</Badge>;
      default:
        return <Badge variant="secondary">Info</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <WarningIcon className="h-5 w-5" />
          Security Events
        </CardTitle>
        <CardDescription>
          Active security events requiring attention
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div>Loading security events...</div>
        ) : events && events.length > 0 ? (
          <div className="space-y-3">
            {events.map((event) => (
              <div key={event.id} className="p-4 border rounded-lg">
                <div className="flex items-start justify-between">
                  <div className="flex gap-3 flex-1">
                    {getSeverityIcon(event.severity)}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{event.event_type}</p>
                        {getSeverityBadge(event.severity)}
                      </div>
                      <p className="text-sm text-muted-foreground">{event.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resolveEvent(event.id)}
                  >
                    <CheckCircleIcon className="h-4 w-4 mr-1" />
                    Resolve
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
            <p>No active security events</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
