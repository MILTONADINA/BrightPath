import { useCallback } from "react";
import { ErrorHandler, AppError } from "@/lib/error-handler";
import { useNavigate } from "react-router-dom";
import { logger } from "@/lib/logger";

export function useErrorHandler() {
  const navigate = useNavigate();

  const handleError = useCallback(
    async (error: unknown, context?: string, customMessage?: string): Promise<AppError> => {
      const appError = await ErrorHandler.handleAndNotify(error, context, customMessage);

      // Log error securely
      logger.error('Application error', error, {
        context,
        errorType: appError.type,
      });

      // Handle auth errors by redirecting to login immediately
      if (ErrorHandler.isType(appError, "auth")) {
        navigate("/auth");
      }

      // Handle permission errors immediately
      if (ErrorHandler.isType(appError, "permission")) {
        navigate("/dashboard");
      }

      return appError;
    },
    [navigate]
  );

  return { handleError };
}