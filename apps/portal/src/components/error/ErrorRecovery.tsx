/**
 * Error Recovery Component
 * Provides UI for error recovery with retry options
 */

import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getRecoveryStrategy, retryWithBackoff } from "@/lib/error-recovery";
import { Box } from "@mui/material";

interface ErrorRecoveryProps {
  error: unknown;
  onRetry?: () => Promise<void>;
  onDismiss?: () => void;
  context?: string;
}

export function ErrorRecovery({
  error,
  onRetry,
  onDismiss,
  context,
}: ErrorRecoveryProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const strategy = getRecoveryStrategy(error);

  const handleRetry = async () => {
    if (!onRetry || !strategy.canRetry) return;

    setIsRetrying(true);
    try {
      await retryWithBackoff(
        async () => {
          await onRetry();
        },
        {
          maxRetries: 3,
          retryDelay: 1000,
          exponentialBackoff: true,
          onRetry: (attempt) => {
            // Retry attempt logged internally by retryWithBackoff
            import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.warn(`[ErrorRecovery] Retry attempt ${attempt}...`);
              })
              .catch(() => {});
          },
        }
      );
    } catch (retryError) {
      // Retry failed, error will be handled by parent
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.error("[ErrorRecovery] Retry failed:", retryError);
        })
        .catch(() => {});
    } finally {
      setIsRetrying(false);
    }
  };

  if (!strategy.shouldShowRetry && !onDismiss) {
    return null;
  }

  return (
    <Alert variant="destructive" sx={{ mt: 2 }}>
      <ErrorIcon sx={{ height: 16, width: 16 }} />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <p>{strategy.message}</p>
        {context && (
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Context: {context}</Box>
        )}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {strategy.canRetry && onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => { void handleRetry(); }}
              disabled={isRetrying}
            >
              {isRetrying ? (
                <>
                  <RefreshIcon sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Retry
                </>
              )}
            </Button>
          )}
          {strategy.action && (
            <Button variant="outline" size="sm" onClick={strategy.action}>
              {strategy.action.name || "Take Action"}
            </Button>
          )}
          {onDismiss && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDismiss}
              disabled={isRetrying}
            >
              <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Dismiss
            </Button>
          )}
        </Box>
      </AlertDescription>
    </Alert>
  );
}
