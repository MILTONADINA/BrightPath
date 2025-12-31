import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useErrorLogs } from "@/hooks/useErrorLogs";
import { formatDistanceToNow } from "date-fns";

export const ErrorLogsTable = ({ tenantId }: { tenantId?: string }) => {
  const { errors, isLoading, resolveError } = useErrorLogs(tenantId);

  if (isLoading) {
    return <div>Loading error logs...</div>;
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
        <div className="space-y-4">
          {errors?.map((error) => (
            <div
              key={error.id}
              className="flex items-start justify-between border-b pb-4 last:border-0"
            >
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={getSeverityColor(error.severity)}>
                    {error.severity}
                  </Badge>
                  <Badge variant="outline">{error.error_type}</Badge>
                  {error.resolved && (
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <CheckCircleIcon className="h-3 w-3" />
                      Resolved
                    </Badge>
                  )}
                </div>
                <p className="text-sm font-medium">{error.message}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(error.created_at), { addSuffix: true })}
                </p>
              </div>
              {!error.resolved && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => resolveError(error.id)}
                >
                  <CheckCircleIcon className="h-4 w-4 mr-2" />
                  Resolve
                </Button>
              )}
            </div>
          ))}
          {!errors || errors.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <ErrorIcon className="h-8 w-8 mx-auto mb-2" />
              <p>No errors logged</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
