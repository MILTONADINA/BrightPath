/**
 * Query Error Fallback Component
 * Displays when React Query encounters an error
 */

import { Button } from "@/components/ui/button";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useQueryClient } from "@tanstack/react-query";

interface QueryErrorFallbackProps {
  error: Error;
  resetError: () => void;
  queryKey?: unknown[];
}

export function QueryErrorFallback({ error, resetError, queryKey }: QueryErrorFallbackProps) {
  const queryClient = useQueryClient();

  const handleRetry = () => {
    if (queryKey) {
      queryClient.invalidateQueries({ queryKey });
    } else {
      queryClient.refetchQueries();
    }
    resetError();
  };

  return (
    <Card className="max-w-2xl w-full mx-auto mt-8">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center">
            <ErrorIcon className="h-6 w-6 text-destructive" />
          </div>
          <div>
            <CardTitle className="text-2xl">Failed to load data</CardTitle>
            <CardDescription>
              We encountered an error while fetching data. Please try again.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>
            <strong>Error:</strong> {error.message || 'Unknown error occurred'}
          </AlertDescription>
        </Alert>

        <div className="flex gap-3">
          <Button onClick={handleRetry} className="flex-1">
            <RefreshIcon className="h-4 w-4 mr-2" />
            Retry
          </Button>
          <Button onClick={resetError} variant="outline" className="flex-1">
            Dismiss
          </Button>
        </div>

        {import.meta.env.DEV && (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium mb-2">
              Technical Details (Development Only)
            </summary>
            <pre className="p-4 bg-muted rounded-lg overflow-auto text-xs">
              {error.stack}
            </pre>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

