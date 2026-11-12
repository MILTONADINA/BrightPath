import React, { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";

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
  /** Overrides for the outer layout box (e.g. a smaller minHeight in a card). */
  sx?: SxProps<Theme>;
  children?: ReactNode;
}

export const ErrorState = React.memo(function ErrorState({
  error,
  title,
  message,
  retry,
  retryLabel,
  showDetails = false,
  className = "",
  sx,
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
    <Box
      sx={[
        { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px', p: 3 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      className={className}
    >
      <Alert variant="destructive" sx={{ maxWidth: '2xl' }}>
        <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
        <AlertTitle>{displayTitle}</AlertTitle>
        <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
          <p>{displayMessage}</p>

          {showDetails && error instanceof Error && error.stack && (
            <Box component="details" sx={{ fontSize: '0.75rem', mt: 1 }}>
              <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 500 }}>{t("errors.technicalDetails")}</Box>
              <Box component="pre" sx={{ mt: 1, overflow: 'auto', p: 1, bgcolor: 'background.default', borderRadius: 1, color: 'text.primary' }}>
                {error.stack}
              </Box>
            </Box>
          )}

          {retry && (
            <Box sx={{ pt: 1 }}>
              <Button onClick={retry} variant="outline" size="sm">
                <RefreshIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                {displayRetryLabel}
              </Button>
            </Box>
          )}

          {children}
        </AlertDescription>
      </Alert>
    </Box>
  );
});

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
        <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', mt: 1, '& > * + *': { mt: 0.5 } }}>
          {errors.map((error, index) => (
            <Box component="li" key={`${index}-${error.substring(0, 10)}`} sx={{ fontSize: '0.875rem' }}>
              {error}
            </Box>
          ))}
        </Box>
      )}
    </ErrorState>
  );
}
