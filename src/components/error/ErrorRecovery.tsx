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
          onRetry: async (attempt) => {
            // Retry attempt logged internally by retryWithBackoff
            await import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.warn(`[ErrorRecovery] Retry attempt ${attempt}...`);
              })
              .catch(() =>
                console.warn("[ErrorRecovery] Logger import failed")
              );
          },
        }
      );
    } catch (retryError) {
      // Retry failed, error will be handled by parent
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.error("[ErrorRecovery] Retry failed:", retryError);
        })
        .catch(() => console.warn("[ErrorRecovery] Logger import failed"));
    } finally {
      setIsRetrying(false);
    }
  };

  if (!strategy.shouldShowRetry && !onDismiss) {
    return null;
  }

  return (
    <Alert variant="destructive" className="mt-4">
      <ErrorIcon className="h-4 w-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{strategy.message}</p>
        {context && (
          <p className="text-xs text-muted-foreground">Context: {context}</p>
        )}
        <div className="flex gap-2">
          {strategy.canRetry && onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRetry}
              disabled={isRetrying}
            >
              {isRetrying ? (
                <>
                  <RefreshIcon className="mr-2 h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshIcon className="mr-2 h-4 w-4" />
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
              <CancelIcon className="mr-2 h-4 w-4" />
              Dismiss
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
