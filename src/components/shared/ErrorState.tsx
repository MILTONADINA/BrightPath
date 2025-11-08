import { ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface ErrorStateProps {
  error?: Error | unknown;
  title?: string;
  message?: string;
  retry?: () => void;
  retryLabel?: string;
  showDetails?: boolean;
  className?: string;
  children?: ReactNode;
}

export function ErrorState({
  error,
  title = "Something went wrong",
  message,
  retry,
  retryLabel = "Try again",
  showDetails = false,
  className = "",
  children,
}: ErrorStateProps) {
  const errorMessage = error instanceof Error ? error.message : message || "An unexpected error occurred";

  return (
    <div className={`flex items-center justify-center min-h-[200px] p-6 ${className}`}>
      <Alert variant="destructive" className="max-w-2xl">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="space-y-3 mt-2">
          <p>{errorMessage}</p>

          {showDetails && error instanceof Error && error.stack && (
            <details className="text-xs mt-2">
              <summary className="cursor-pointer font-medium">Technical details</summary>
              <pre className="mt-2 overflow-auto p-2 bg-background rounded text-foreground">
                {error.stack}
              </pre>
            </details>
          )}

          {retry && (
            <div className="pt-2">
              <Button onClick={retry} variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                {retryLabel}
              </Button>
            </div>
          )}
          
          {children}
        </AlertDescription>
      </Alert>
    </div>
  );
}

// Preset error states for common scenarios
export function NetworkErrorState({ retry }: { retry?: () => void }) {
  return (
    <ErrorState
      title="Network Error"
      message="Unable to connect to the server. Please check your internet connection and try again."
      retry={retry}
      retryLabel="Reconnect"
    />
  );
}

export function NotFoundErrorState({ resourceName }: { resourceName?: string }) {
  return (
    <ErrorState
      title="Not Found"
      message={`The ${resourceName || "resource"} you're looking for doesn't exist or has been removed.`}
    />
  );
}

export function PermissionErrorState() {
  return (
    <ErrorState
      title="Access Denied"
      message="You don't have permission to perform this action. Contact your administrator if you believe this is an error."
    />
  );
}

export function ValidationErrorState({
  errors,
  retry,
}: {
  errors: string[];
  retry?: () => void;
}) {
  return (
    <ErrorState
      title="Validation Error"
      message={errors.length > 1 ? "Multiple validation errors occurred:" : errors[0]}
      retry={retry}
      retryLabel="Fix and retry"
    >
      {errors.length > 1 && (
        <ul className="list-disc list-inside mt-2 space-y-1">
          {errors.map((error, index) => (
            <li key={index} className="text-sm">
              {error}
            </li>
          ))}
        </ul>
      )}
    </ErrorState>
  );
}

