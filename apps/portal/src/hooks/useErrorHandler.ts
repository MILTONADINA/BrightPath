import { useCallback } from "react";
import { ErrorHandler, TypedAppError } from "@/lib/error-handler";
import { useNavigate } from "react-router-dom";
import { logger } from "@/lib/logger";
import * as authApi from "@/lib/api/auth";

export function useErrorHandler() {
  const navigate = useNavigate();

  const handleError = useCallback(
    async (
      error: unknown,
      context?: string,
      customMessage?: string
    ): Promise<TypedAppError> => {
      const appError = await ErrorHandler.handleAndNotify(
        error,
        context,
        customMessage
      );

      // Get current user and tenant for context using auth API
      let userId: string | undefined;
      let tenantId: string | undefined;
      try {
        const userProfile = await authApi.fetchCurrentUser();
        userId = userProfile?.id;
        tenantId = userProfile?.tenant_id;
      } catch {
        // Silently handle auth/profile fetch errors
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.error(
              "[useErrorHandler] Failed to fetch user context"
            );
          })
          .catch(() => {});
      }

      // Log error securely with full context
      try {
        logger.error("Application error", error, {
          context,
          errorType: appError.type,
          userId,
          tenantId,
        });
      } catch {
        // Silently handle logging errors
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.error("[useErrorHandler] Failed to log error");
          })
          .catch(() => {});
      }

      // Handle auth errors by redirecting to login immediately
      if (ErrorHandler.isType(appError, "auth")) {
        try {
          void navigate("/auth"); // navigate never rejects
        } catch {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("[useErrorHandler] Navigation error (auth)");
            })
            .catch(() => {});
        }
      }

      // Handle permission errors immediately
      if (ErrorHandler.isType(appError, "permission")) {
        try {
          void navigate("/dashboard"); // navigate never rejects
        } catch {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("[useErrorHandler] Navigation error (permission)");
            })
            .catch(() => {});
        }
      }

      return appError;
    },
    [navigate]
  );

  return { handleError };
}
