import { useCallback } from "react";
import { ErrorHandler, AppError } from "@/lib/error-handler";
import { useNavigate } from "react-router-dom";
import { logger } from "@/lib/logger";

export function useErrorHandler() {
  const navigate = useNavigate();

  const handleError = useCallback(
    async (error: any, context?: string, customMessage?: string): Promise<AppError> => {
      const appError = await ErrorHandler.handleAndNotify(error, context, customMessage);

      // Log error securely
      logger.error('Application error', error, {
        context,
        errorType: appError.type,
      });

      // Handle auth errors by redirecting to login
      if (ErrorHandler.isType(appError, "auth")) {
        setTimeout(() => {
          navigate("/auth");
        }, 2000);
      }

      // Handle permission errors
      if (ErrorHandler.isType(appError, "permission")) {
        setTimeout(() => {
          navigate("/dashboard");
        }, 2000);
      }

      return appError;
    },
    [navigate]
  );

  return { handleError };
}