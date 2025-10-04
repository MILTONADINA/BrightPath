/**
 * Centralized error handling utilities
 */

import { toast } from "sonner";
import { logger } from "./logger";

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
  details?: any;
  timestamp: Date;
}

export class ErrorHandler {
  /**
   * Handle and categorize errors
   */
  static async handle(error: any, context?: string): Promise<AppError> {
    const appError: AppError = {
      type: "unknown",
      message: "An unexpected error occurred",
      timestamp: new Date(),
    };

    // Network errors
    if (error.message?.includes("fetch") || error.message?.includes("network")) {
      appError.type = "network";
      appError.message = "Network connection error. Please check your internet connection.";
    }
    // Supabase errors
    else if (error.code) {
      switch (error.code) {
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
          appError.message = error.message || "A server error occurred";
      }
    }
    // Authentication errors
    else if (error.message?.includes("auth") || error.message?.includes("token")) {
      appError.type = "auth";
      appError.message = "Authentication error. Please sign in again.";
    }
    // Generic errors
    else if (error.message) {
      appError.message = error.message;
    }

    appError.details = error;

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
  static async handleAndNotify(error: any, context?: string, customMessage?: string): Promise<AppError> {
    const appError = await this.handle(error, context);
    this.notify(appError, customMessage);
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
  let lastError: any;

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