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
import { Box } from "@mui/material";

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
        void navigate(-1); // void: router navigation does not reject unhandled
      } else if (friendlyError.action === "refresh") {
        window.location.reload();
      } else if (friendlyError.action && friendlyError.action.startsWith("/")) {
        void navigate(friendlyError.action); // void: router navigation does not reject unhandled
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
        .catch(() => {});
    }
  };

  const content = (
    <>
      <ErrorIcon sx={{ height: 16, width: 16 }} />
      <AlertTitle>{friendlyError.title}</AlertTitle>
      <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <p>{friendlyError.message}</p>
        {(friendlyError.action || (showRetry && onRetry)) && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {friendlyError.action && friendlyError.actionLabel && (
              <Button
                variant={
                  friendlyError.action === "retry" ? "default" : "outline"
                }
                size="sm"
                onClick={handleAction}
                sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
              >
                {friendlyError.action === "retry" && (
                  <RefreshIcon sx={{ height: 16, width: 16 }} />
                )}
                {friendlyError.action === "back" && (
                  <ArrowBackIcon sx={{ height: 16, width: 16 }} />
                )}
                {friendlyError.action?.startsWith("/") && (
                  <OpenInNewIcon sx={{ height: 16, width: 16 }} />
                )}
                {friendlyError.actionLabel}
              </Button>
            )}
            {showRetry && onRetry && friendlyError.action !== "retry" && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
              >
                <RefreshIcon sx={{ height: 16, width: 16 }} />
                Retry
              </Button>
            )}
            {onDismiss && (
              <Button variant="ghost" size="sm" onClick={onDismiss}>
                Dismiss
              </Button>
            )}
          </Box>
        )}
      </AlertDescription>
    </>
  );

  if (variant === "page") {
    return (
      <div className={className}>
        <Card sx={{ maxWidth: 'md', width: '100%' }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
              {friendlyError.title}
            </CardTitle>
            <CardDescription>{friendlyError.message}</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {(friendlyError.action || (showRetry && onRetry)) && (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {friendlyError.action && friendlyError.actionLabel && (
                  <Button
                    onClick={handleAction}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                  >
                    {friendlyError.action === "retry" && (
                      <RefreshIcon sx={{ height: 16, width: 16 }} />
                    )}
                    {friendlyError.action === "back" && (
                      <ArrowBackIcon sx={{ height: 16, width: 16 }} />
                    )}
                    {friendlyError.actionLabel}
                  </Button>
                )}
                {showRetry && onRetry && friendlyError.action !== "retry" && (
                  <Button
                    variant="outline"
                    onClick={onRetry}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                  >
                    <RefreshIcon sx={{ height: 16, width: 16 }} />
                    Retry
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() => {
                    try {
                      void navigate("/dashboard"); // void: router navigation does not reject unhandled
                    } catch (error) {
                      import("@/lib/production-logger")
                        .then(({ prodConsole }) => {
                          prodConsole.error(
                            "[ErrorDisplay] Navigation error:",
                            error
                          );
                        })
                        .catch(() => {});
                    }
                  }}
                >
                  Go to Dashboard
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <Card className={className}>
        <CardContent sx={{ pt: 3 }}>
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
