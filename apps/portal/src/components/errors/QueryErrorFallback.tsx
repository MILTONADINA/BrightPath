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
import { Box } from "@mui/material";

interface QueryErrorFallbackProps {
  error: Error;
  resetError: () => void;
  queryKey?: unknown[];
}

export function QueryErrorFallback({ error, resetError, queryKey }: QueryErrorFallbackProps) {
  const queryClient = useQueryClient();

  const handleRetry = () => {
    if (queryKey) {
      void queryClient.invalidateQueries({ queryKey }); // void: invalidateQueries does not reject by default
    } else {
      void queryClient.refetchQueries(); // void: refetchQueries does not reject by default
    }
    resetError();
  };

  return (
    <Card sx={{ maxWidth: '2xl', width: '100%', mx: 'auto', mt: 4 }}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ height: 48, width: 48, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'error.light', opacity: 0.9 }}>
            <ErrorIcon sx={{ height: 24, width: 24, color: 'error.main' }} />
          </Box>
          <div>
            <CardTitle sx={{ fontSize: '1.5rem' }}>Failed to load data</CardTitle>
            <CardDescription>
              We encountered an error while fetching data. Please try again.
            </CardDescription>
          </div>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert variant="destructive">
          <AlertDescription>
            <strong>Error:</strong> {error.message || 'Unknown error occurred'}
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button onClick={handleRetry} sx={{ flex: 1 }}>
            <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Retry
          </Button>
          <Button onClick={resetError} variant="outline" sx={{ flex: 1 }}>
            Dismiss
          </Button>
        </Box>

        {import.meta.env.DEV && (
          <Box component="details" sx={{ fontSize: '0.875rem' }}>
            <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 500, mb: 1 }}>
              Technical Details (Development Only)
            </Box>
            <Box component="pre" sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2, overflow: 'auto', fontSize: '0.75rem' }}>
              {error.stack}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

