import { Badge } from "@/components/ui/badge";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoIcon from "@mui/icons-material/Info";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSecurityEvents } from "@/hooks/useSecurityEvents";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function SecurityEventsList() {
  const { events, isLoading, error, resolveEvent } = useSecurityEvents({ resolved: false });

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "high":
      case "warning":
        return <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      default:
        return <InfoIcon sx={{ height: 16, width: 16, color: 'info.main' }} />;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>;
      case "high":
      case "warning":
        return <Badge sx={{ bgcolor: 'warning.main', color: 'warning.contrastText' }}>Warning</Badge>;
      default:
        return <Badge variant="secondary">Info</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningIcon sx={{ height: 20, width: 20 }} />
          Security Events
        </CardTitle>
        <CardDescription>
          Active security events requiring attention
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} title="Security events unavailable" />
        ) : isLoading ? (
          <div>Loading security events...</div>
        ) : events && events.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {events.map((event) => (
              <Box key={event.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', gap: 1.5, flex: 1 }}>
                    {getSeverityIcon(event.severity)}
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{event.event_type}</Box>
                        {getSeverityBadge(event.severity)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{event.description}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                      </Box>
                    </Box>
                  </Box>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resolveEvent(event.id)}
                  >
                    <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                    Resolve
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
            <p>No active security events</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
