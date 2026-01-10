import { ReactNode } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTranslation } from "react-i18next";
import { useTranslatedError } from "@/lib/i18n-error-messages";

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
  title,
  message,
  retry,
  retryLabel,
  showDetails = false,
  className = "",
  children,
}: ErrorStateProps) {
  const { t } = useTranslation();
  const getTranslatedError = useTranslatedError();

  // Use translated error if error object is provided
  const translatedError = error ? getTranslatedError(error) : null;
  const displayTitle = title || translatedError?.title || t("errors.generic");
  const displayMessage = message || translatedError?.message || t("errors.genericMessage");
  const displayRetryLabel = retryLabel || t("common.retry");

  return (
    <div className={`flex items-center justify-center min-h-[200px] p-6 ${className}`}>
      <Alert variant="destructive" className="max-w-2xl">
        <ErrorIcon className="h-4 w-4" />
        <AlertTitle>{displayTitle}</AlertTitle>
        <AlertDescription className="space-y-3 mt-2">
          <p>{displayMessage}</p>

          {showDetails && error instanceof Error && error.stack && (
            <details className="text-xs mt-2">
              <summary className="cursor-pointer font-medium">{t("errors.technicalDetails")}</summary>
              <pre className="mt-2 overflow-auto p-2 bg-background rounded text-foreground">
                {error.stack}
              </pre>
            </details>
          )}

          {retry && (
            <div className="pt-2">
              <Button onClick={retry} variant="outline" size="sm">
                <RefreshIcon className="h-4 w-4 mr-2" />
                {displayRetryLabel}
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
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t("errors.network.connectionProblem")}
      message={t("errors.network.connectionProblemMessage")}
      retry={retry}
      retryLabel={t("common.reconnect")}
    />
  );
}

export function NotFoundErrorState({ resourceName }: { resourceName?: string }) {
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t("errors.notFound.title")}
      message={t("errors.notFound.message", { resource: resourceName || t("common.resource") })}
    />
  );
}

export function PermissionErrorState() {
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t("errors.permission.title")}
      message={t("errors.permission.message")}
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
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t("errors.validation.title")}
      message={errors.length > 1 ? t("errors.validation.multipleErrors") : errors[0]}
      retry={retry}
      retryLabel={t("errors.validation.fixAndRetry")}
    >
      {errors.length > 1 && (
        <ul className="list-disc list-inside mt-2 space-y-1">
          {errors.map((error, index) => (
            <li key={`${index}-${error.substring(0, 10)}`} className="text-sm">
              {error}
            </li>
          ))}
        </ul>
      )}
    </ErrorState>
  );
}

