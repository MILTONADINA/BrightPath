import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useErrorLogs } from "@/hooks/useErrorLogs";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export const ErrorLogsTable = ({ tenantId }: { tenantId?: string }) => {
  const { errors, isLoading, error, refetch, resolveError } = useErrorLogs(tenantId);

  if (isLoading) {
    return <Box role="status">Loading error logs...</Box>;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load error logs"
        retry={() => void refetch()}
      />
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "destructive";
      case "high":
        return "destructive";
      case "medium":
        return "default";
      case "low":
        return "secondary";
      default:
        return "default";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Error Logs</CardTitle>
        <CardDescription>Recent system errors and their resolution status</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {errors?.map((error) => (
            <Box
              key={error.id}
              sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider', pb: 2, '&:last-child': { borderBottom: 0 } }}
            >
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Badge variant={getSeverityColor(error.severity)}>
                    {error.severity}
                  </Badge>
                  <Badge variant="outline">{error.error_type}</Badge>
                  {error.resolved && (
                    <Badge variant="secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CheckCircleIcon sx={{ height: 12, width: 12 }} />
                      Resolved
                    </Badge>
                  )}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{error.message}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {formatDistanceToNow(new Date(error.created_at), { addSuffix: true })}
                </Box>
              </Box>
              {!error.resolved && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => resolveError(error.id)}
                >
                  <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Resolve
                </Button>
              )}
            </Box>
          ))}
          {(!errors || errors.length === 0) && (
            <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              <ErrorIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1 }} />
              <Box component="p">No errors logged</Box>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};
