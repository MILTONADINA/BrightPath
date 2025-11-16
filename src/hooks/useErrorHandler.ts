import { useCallback } from "react";
import { ErrorHandler, TypedAppError } from "@/lib/error-handler";
import { useNavigate } from "react-router-dom";
import { logger } from "@/lib/logger";
import { supabase } from "@/integrations/supabase/client.ts";

export function useErrorHandler() {
  const navigate = useNavigate();

  const handleError = useCallback(
    async (error: unknown, context?: string, customMessage?: string): Promise<TypedAppError> => {
      const appError = await ErrorHandler.handleAndNotify(error, context, customMessage);

      // Get current user and tenant for context
      let user = null;
      let profile = null;
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        user = authUser;
        if (user) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('tenant_id')
            .eq('id', user.id)
            .single();
          profile = profileData;
        }
      } catch (error) {
        // Silently handle auth/profile fetch errors to prevent console errors
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error('[useErrorHandler] Failed to fetch user context:', error);
        }).catch(() => {});
      }

      // Log error securely with full context
      try {
        logger.error('Application error', error, {
          context,
          errorType: appError.type,
          userId: user?.id,
          tenantId: profile?.tenant_id,
        });
      } catch (logError) {
        // Silently handle logging errors to prevent console errors
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error('[useErrorHandler] Failed to log error:', logError);
        }).catch(() => {});
      }

      // Handle auth errors by redirecting to login immediately
      if (ErrorHandler.isType(appError, "auth")) {
        try {
          navigate("/auth");
        } catch (error) {
          // Silently handle navigation errors to prevent console errors
          import("@/lib/production-logger").then(({ prodConsole }) => {
            prodConsole.error('[useErrorHandler] Navigation error (auth):', error);
          }).catch(() => {});
        }
      }

      // Handle permission errors immediately
      if (ErrorHandler.isType(appError, "permission")) {
        try {
          navigate("/dashboard");
        } catch (error) {
          // Silently handle navigation errors to prevent console errors
          import("@/lib/production-logger").then(({ prodConsole }) => {
            prodConsole.error('[useErrorHandler] Navigation error (permission):', error);
          }).catch(() => {});
        }
      }

      return appError;
    },
    [navigate]
  );

  return { handleError };
}
