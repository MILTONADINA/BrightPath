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
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = user ? await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single() : { data: null };

      // Log error securely with full context
      logger.error('Application error', error, {
        context,
        errorType: appError.type,
        userId: user?.id,
        tenantId: profile?.tenant_id,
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