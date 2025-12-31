/**
 * Error Display Component
 * Shows user-friendly error messages with recovery actions
 * Replaces all technical error displays throughout the app
 */

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { getUserFriendlyError } from "@/lib/error-messages";
import { cn } from "@/lib/utils";

interface ErrorDisplayProps {
  error: unknown;
  context?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
  variant?: "inline" | "card" | "page";
  showRetry?: boolean;
}

export function ErrorDisplay({
  error,
  context,
  onRetry,
  onDismiss,
  className,
  variant = "inline",
  showRetry = true,
}: ErrorDisplayProps) {
  const navigate = useNavigate();
  const friendlyError = getUserFriendlyError(error, context);

  const handleAction = () => {
    try {
      if (friendlyError.action === "retry" && onRetry) {
        onRetry();
      } else if (friendlyError.action === "back") {
        navigate(-1);
      } else if (friendlyError.action === "refresh") {
        window.location.reload();
      } else if (friendlyError.action && friendlyError.action.startsWith("/")) {
        navigate(friendlyError.action);
      } else if (friendlyError.action === "download-template") {
        // Trigger template download - implement based on context
        // Template download logic should be implemented in the component using this
      }
    } catch (error) {
      // Silently handle navigation errors to prevent console errors
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.error("[ErrorDisplay] Navigation error:", error);
        })
        .catch(() =>
          console.error("[ErrorDisplay] Logger import failed, error:", error)
        );
    }
  };

  const content = (
    <>
      <ErrorIcon className="h-4 w-4" />
      <AlertTitle>{friendlyError.title}</AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{friendlyError.message}</p>
        {(friendlyError.action || (showRetry && onRetry)) && (
          <div className="flex flex-wrap gap-2">
            {friendlyError.action && friendlyError.actionLabel && (
              <Button
                variant={
                  friendlyError.action === "retry" ? "default" : "outline"
                }
                size="sm"
                onClick={handleAction}
                className="flex items-center gap-2"
              >
                {friendlyError.action === "retry" && (
                  <RefreshIcon className="h-4 w-4" />
                )}
                {friendlyError.action === "back" && (
                  <ArrowBackIcon className="h-4 w-4" />
                )}
                {friendlyError.action?.startsWith("/") && (
                  <OpenInNewIcon className="h-4 w-4" />
                )}
                {friendlyError.actionLabel}
              </Button>
            )}
            {showRetry && onRetry && friendlyError.action !== "retry" && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="flex items-center gap-2"
              >
                <RefreshIcon className="h-4 w-4" />
                Retry
              </Button>
            )}
            {onDismiss && (
              <Button variant="ghost" size="sm" onClick={onDismiss}>
                Dismiss
              </Button>
            )}
          </div>
        )}
      </AlertDescription>
    </>
  );

  if (variant === "page") {
    return (
      <div
        className={cn(
          "flex items-center justify-center min-h-[60vh]",
          className
        )}
      >
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ErrorIcon className="h-5 w-5 text-destructive" />
              {friendlyError.title}
            </CardTitle>
            <CardDescription>{friendlyError.message}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(friendlyError.action || (showRetry && onRetry)) && (
              <div className="flex flex-wrap gap-2">
                {friendlyError.action && friendlyError.actionLabel && (
                  <Button
                    onClick={handleAction}
                    className="flex items-center gap-2"
                  >
                    {friendlyError.action === "retry" && (
                      <RefreshIcon className="h-4 w-4" />
                    )}
                    {friendlyError.action === "back" && (
                      <ArrowBackIcon className="h-4 w-4" />
                    )}
                    {friendlyError.actionLabel}
                  </Button>
                )}
                {showRetry && onRetry && friendlyError.action !== "retry" && (
                  <Button
                    variant="outline"
                    onClick={onRetry}
                    className="flex items-center gap-2"
                  >
                    <RefreshIcon className="h-4 w-4" />
                    Retry
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() => {
                    try {
                      navigate("/dashboard");
                    } catch (error) {
                      import("@/lib/production-logger")
                        .then(({ prodConsole }) => {
                          prodConsole.error(
                            "[ErrorDisplay] Navigation error:",
                            error
                          );
                        })
                        .catch(() =>
                          console.error(
                            "[ErrorDisplay] Logger import failed, error:",
                            error
                          )
                        );
                    }
                  }}
                >
                  Go to Dashboard
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <Card className={cn("border-destructive", className)}>
        <CardContent className="pt-6">
          <Alert variant="destructive">{content}</Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Alert variant="destructive" className={className}>
      {content}
    </Alert>
  );
}

// Note: useErrorHandler is exported from src/hooks/useErrorHandler.ts
// This file only exports the ErrorDisplay component
