
import { prodConsole } from "@/lib/production-logger";

export class PaymentError extends Error {
  constructor(message: string, public provider: string, public code?: string) {
    super(message);
    this.name = "PaymentError";
  }
}

export class InitiationError extends PaymentError {
  constructor(message: string, provider: string, code?: string) {
    super(message, provider, code);
    this.name = "InitiationError";
  }
}

export class VerificationError extends PaymentError {
  constructor(message: string, provider: string, code?: string) {
    super(message, provider, code);
    this.name = "VerificationError";
  }
}

export class WebhookError extends PaymentError {
  constructor(message: string, provider: string, code?: string) {
    super(message, provider, code);
    this.name = "WebhookError";
  }
}

export function handlePaymentError(error: unknown, provider: string, context: string): { success: false; error: string; provider: string } {
  if (error instanceof PaymentError) {
    prodConsole.error(`${context} Error (${error.provider}, ${error.code}):`, error.message);
    return { success: false, error: error.message, provider: error.provider };
  }

  const message = error instanceof Error ? error.message : "An unknown error occurred";
  prodConsole.error(`${context} Exception (${provider}):`, message);
  return { success: false, error: message, provider };
}
