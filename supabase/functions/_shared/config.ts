/**
 * Edge Functions Configuration with Fail-Fast Validation
 * 
 * Production: Requires all critical environment variables
 * Development: Allows sandbox defaults for testing
 */

import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const ENV = Deno.env.get("ENV") || "development";
const isProduction = ENV === "production";

// Schema with conditional validation based on environment
const configSchema = z.object({
  env: z.enum(["development", "staging", "production"]),
  allowedOrigin: isProduction 
    ? z.string().url("ALLOWED_ORIGIN must be a valid URL in production")
    : z.string().default("*"),
  
  mpesa: z.object({
    authUrl: z.string().url(),
    stkPushUrl: z.string().url(),
    consumerKey: isProduction 
      ? z.string().min(1, "MPESA_CONSUMER_KEY required in production")
      : z.string().default("sandbox_key"),
    consumerSecret: isProduction
      ? z.string().min(1, "MPESA_CONSUMER_SECRET required in production")
      : z.string().default("sandbox_secret"),
    shortcode: isProduction
      ? z.string().min(1, "MPESA_SHORTCODE required in production")
      : z.string().default("174379"),
    passkey: isProduction
      ? z.string().min(1, "MPESA_PASSKEY required in production")
      : z.string().default("sandbox_passkey"),
    callbackUrl: isProduction
      ? z.string().url("MPESA_CALLBACK_URL must be valid URL in production")
      : z.string().default("https://sandbox.callback.url"),
  }),

  sms: z.object({
    apiBaseUrl: z.string().url(),
    apiKey: isProduction
      ? z.string().min(1, "SMS_API_KEY required in production")
      : z.string().optional(),
  }),

  whatsapp: z.object({
    apiBaseUrl: z.string().url(),
    apiVersion: z.string().default("v18.0"),
    apiKey: isProduction
      ? z.string().min(1, "WHATSAPP_API_KEY required in production")
      : z.string().optional(),
  }),

  timeouts: z.object({
    default: z.number().positive().default(30000),
    payment: z.number().positive().default(60000),
  }),

  retry: z.object({
    maxAttempts: z.number().int().min(1).max(5).default(3),
    baseDelay: z.number().positive().default(1000),
  }),

  pagination: z.object({
    defaultLimit: z.number().int().positive().default(50),
    maxLimit: z.number().int().positive().default(1000),
  }),
});

export type EdgeConfig = z.infer<typeof configSchema>;

/**
 * Load and validate configuration
 * Throws immediately if required vars are missing in production
 */
function loadConfig(): EdgeConfig {
  const rawConfig = {
    env: ENV as "development" | "staging" | "production",
    allowedOrigin: Deno.env.get("ALLOWED_ORIGIN") || (isProduction ? undefined : "*"),
    
    mpesa: {
      authUrl: Deno.env.get("MPESA_AUTH_URL") || "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
      stkPushUrl: Deno.env.get("MPESA_STK_PUSH_URL") || "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
      consumerKey: Deno.env.get("MPESA_CONSUMER_KEY"),
      consumerSecret: Deno.env.get("MPESA_CONSUMER_SECRET"),
      shortcode: Deno.env.get("MPESA_SHORTCODE"),
      passkey: Deno.env.get("MPESA_PASSKEY"),
      callbackUrl: Deno.env.get("MPESA_CALLBACK_URL"),
    },

    sms: {
      apiBaseUrl: Deno.env.get("SMS_API_BASE_URL") || "https://api.sandbox.africastalking.com",
      apiKey: Deno.env.get("SMS_API_KEY"),
    },

    whatsapp: {
      apiBaseUrl: Deno.env.get("WHATSAPP_API_BASE_URL") || "https://graph.facebook.com",
      apiVersion: Deno.env.get("WHATSAPP_API_VERSION") || "v18.0",
      apiKey: Deno.env.get("WHATSAPP_API_KEY"),
    },

    timeouts: {
      default: parseInt(Deno.env.get("EDGE_FUNCTION_TIMEOUT") || "30000", 10),
      payment: parseInt(Deno.env.get("PAYMENT_TIMEOUT") || "60000", 10),
    },

    retry: {
      maxAttempts: parseInt(Deno.env.get("RETRY_MAX_ATTEMPTS") || "3", 10),
      baseDelay: parseInt(Deno.env.get("RETRY_BASE_DELAY") || "1000", 10),
    },

    pagination: {
      defaultLimit: parseInt(Deno.env.get("DEFAULT_PAGINATION_LIMIT") || "50", 10),
      maxLimit: parseInt(Deno.env.get("MAX_PAGINATION_LIMIT") || "1000", 10),
    },
  };

  try {
    return configSchema.parse(rawConfig);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
      throw new Error(
        `Configuration validation failed (ENV=${ENV}): ${issues}. ` +
        `Check supabase/.env.example for required variables.`
      );
    }
    throw error;
  }
}

// Export validated config - will throw on startup if invalid
export const edgeConfig = loadConfig();

// Helper to create standard error responses
export function createErrorResponse(
  error: string,
  code?: string,
  details?: Record<string, unknown>,
  status = 400
): Response {
  return new Response(
    JSON.stringify({ error, code, details }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    }
  );
}

// Helper for retry with exponential backoff and jitter
export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  context: string,
  maxAttempts = edgeConfig.retry.maxAttempts
): Promise<T> {
  let lastError: Error | undefined;
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt < maxAttempts - 1) {
        const delay = edgeConfig.retry.baseDelay * Math.pow(2, attempt);
        const jitter = Math.random() * 1000;
        console.warn(`${context} failed (attempt ${attempt + 1}/${maxAttempts}), retrying in ${delay + jitter}ms`);
        await new Promise((resolve) => setTimeout(resolve, delay + jitter));
      }
    }
  }
  
  throw new Error(`${context} failed after ${maxAttempts} attempts: ${lastError?.message}`);
}
