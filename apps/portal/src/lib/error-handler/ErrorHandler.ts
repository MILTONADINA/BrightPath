/**
 * Centralized error handling utilities
 * Handles browser extension errors and other non-critical errors gracefully
 */

import { toast } from "sonner";
import { AppError, normalizeError } from "../error-types";

export type ErrorType = "auth" | "permission" | "network" | "validation" | "unknown";

export interface TypedAppError extends AppError {
  type: ErrorType;
}

export class ErrorHandler {
  static async handleAndNotify(error: unknown, context?: string, customMessage?: string): Promise<TypedAppError> {
    const appError = normalizeError(error) as TypedAppError;
    appError.type = this.determineErrorType(error);
    let message = customMessage || appError.message || "An error occurred";
    if (!customMessage) message = this.makeUserFriendly(message, appError.type);
    toast.error(message);
    import("@/lib/production-logger").then(({ prodConsole }) => { prodConsole.error(`[${context || "Error"}]`, error); }).catch(() => {});
    return appError;
  }

  static isType(error: TypedAppError, type: ErrorType): boolean { return error.type === type; }

  private static makeUserFriendly(message: string, type: ErrorType): string {
    if (type === "network" || message.includes("fetch") || message.includes("network")) return "We couldn't connect to the server. Please check your internet connection and try again.";
    if (type === "auth" || message.includes("auth") || message.includes("unauthorized")) return "Your session has expired. Please sign in again.";
    if (type === "permission" || message.includes("permission") || message.includes("forbidden")) return "You don't have permission to perform this action. Contact your administrator if you need access.";
    if (message.includes("PGRST") || message.includes("database") || message.includes("SQL")) return "Something went wrong. Please try again, or contact support if the problem persists.";
    if (type === "validation" || message.includes("constraint") || message.includes("violation")) {
      if (message.includes("unique") || message.includes("duplicate")) return "This record already exists. Please check your input and try again.";
      return "Please check your input and try again.";
    }
    if (message.includes("quota") || message.includes("limit") || message.includes("exceeded")) return message;
    if (message.includes("payment") || message.includes("transaction")) {
      if (message.includes("failed") || message.includes("declined")) return "Your payment couldn't be completed. If you were charged, contact support with your transaction code.";
      return "There was a problem processing your payment. Please try again or use a different payment method.";
    }
    return message;
  }

  private static determineErrorType(error: unknown): ErrorType {
    if (typeof error === "object" && error !== null) {
      const errorObj = error as Record<string, unknown>;
      if (errorObj.message?.toString().toLowerCase().includes("auth") || errorObj.message?.toString().toLowerCase().includes("unauthorized") || errorObj.message?.toString().toLowerCase().includes("not authenticated") || errorObj.code === "PGRST301" || errorObj.status === 401) return "auth";
      if (errorObj.code === "42501" || errorObj.code === "PGRST301" || errorObj.message?.toString().toLowerCase().includes("permission") || errorObj.message?.toString().toLowerCase().includes("forbidden") || errorObj.status === 403) return "permission";
      if (errorObj.status || errorObj.statusText || (error instanceof TypeError && error.message.includes("fetch"))) return "network";
      if (errorObj.field || errorObj.constraint || errorObj.code === "23505" || errorObj.code === "23503") return "validation";
    }
    return "unknown";
  }
}

export type { AppError } from "../error-types";
