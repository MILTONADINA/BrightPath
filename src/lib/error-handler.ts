import { toast } from "sonner";
import { logger } from "./logger";
import { getErrorMessage, getErrorCode, getErrorDetails, isError, hasCode } from "./error-utils";
import { supabase } from "@/integrations/supabase/client.ts";

export type ErrorType =
  | "network"
  | "validation"
  | "auth"
  | "permission"
  | "not_found"
  | "server"
  | "unknown";

export interface AppError {
  type: ErrorType;
  message: string;
  details?: Record<string, unknown>;
  timestamp: Date;
}

export class ErrorHandler {
  /**
   * Handle and categorize errors
   */
  static async handle(error: unknown, context?: string): Promise<AppError> {
    const appError: AppError = {
      type: "unknown",
      message: "An unexpected error occurred",
      timestamp: new Date(),
    };

    const errorMessage = getErrorMessage(error);

    // Network errors
    if (errorMessage.includes("fetch") || errorMessage.includes("network")) {
      appError.type = "network";
      appError.message = "Network connection error. Please check your internet connection.";
    }
    // Supabase errors
    else if (hasCode(error)) {
      const code = getErrorCode(error);
      switch (code) {
        case "PGRST116":
          appError.type = "not_found";
          appError.message = "The requested resource was not found";
          break;
        case "23505":
          appError.type = "validation";
          appError.message = "This record already exists";
          break;
        case "23503":
          appError.type = "validation";
          appError.message = "Cannot delete: related records exist";
          break;
        case "42501":
          appError.type = "permission";
          appError.message = "You don't have permission to perform this action";
          break;
        default:
          appError.type = "server";
          appError.message = errorMessage || "A server error occurred";
      }
    }
    // Authentication errors
    else if (errorMessage.includes("auth") || errorMessage.includes("token")) {
      appError.type = "auth";
      appError.message = "Authentication error. Please sign in again.";
    }
    // Generic errors
    else {
      appError.message = errorMessage;
    }

    appError.details = getErrorDetails(error);

    // Log error using production-safe logger
    const { prodConsole } = await import('./production-logger');
    prodConsole.error(`[${appError.type.toUpperCase()}] ${context || "Error"}:`, error);

    return appError;
  }

  /**
   * Display error toast notification
   */
  static notify(error: AppError, customMessage?: string) {
    toast.error(customMessage || error.message, {
      description: error.type !== "unknown" ? `Error type: ${error.type}` : undefined,
    });
  }

  /**
   * Handle error and show notification
   */
  static async handleAndNotify(error: unknown, context?: string, customMessage?: string): Promise<AppError> {
    const appError = await this.handle(error, context);
    this.notify(appError, customMessage);
    
    // Log to database
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user?.id)
        .maybeSingle();

      await supabase.from('error_logs').insert({
        tenant_id: profile?.tenant_id || null,
        user_id: user?.id || null,
        error_type: appError.type,
        severity: (appError.type === 'network' || appError.type === 'validation' ? 'medium' : 
                  appError.type === 'auth' || appError.type === 'permission' ? 'high' : 'critical') as 'low' | 'medium' | 'high' | 'critical',
        message: customMessage || appError.message,
        stack_trace: isError(error) ? error.stack || null : null,
        context: {
          originalContext: context,
          errorDetails: appError.details,
          timestamp: appError.timestamp.toISOString(),
        } as Record<string, unknown>,
      });
    } catch (logError) {
      // Silent fail for logging errors - don't interrupt user flow
      const { prodConsole } = await import('./production-logger');
      prodConsole.error('Failed to log error to database:', logError);
    }
    
    return appError;
  }

  /**
   * Check if error is of specific type
   */
  static isType(error: AppError, type: ErrorType): boolean {
    return error.type === type;
  }
}

/**
 * Retry failed operations with exponential backoff
 */
export async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      if (attempt < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, attempt);
        const { prodConsole } = await import('./production-logger');
        prodConsole.debug(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}