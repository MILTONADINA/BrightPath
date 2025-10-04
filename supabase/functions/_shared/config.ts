/**
 * Edge Functions Configuration
 * Centralizes all environment-dependent values
 */

import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const configSchema = z.object({
  mpesa: z.object({
    authUrl: z.string().url(),
    stkPushUrl: z.string().url(),
  }),
  sms: z.object({
    apiBaseUrl: z.string().url(),
  }),
  whatsapp: z.object({
    apiBaseUrl: z.string().url(),
    apiVersion: z.string().default("v18.0"),
  }),
  timeout: z.object({
    default: z.number().positive().default(30000),
  }),
});

export type EdgeConfig = z.infer<typeof configSchema>;

export const edgeConfig = configSchema.parse({
  mpesa: {
    authUrl: Deno.env.get("MPESA_AUTH_URL") || "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
    stkPushUrl: Deno.env.get("MPESA_STK_PUSH_URL") || "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
  },
  sms: {
    apiBaseUrl: Deno.env.get("SMS_API_BASE_URL") || "https://api.sandbox.africastalking.com",
  },
  whatsapp: {
    apiBaseUrl: Deno.env.get("WHATSAPP_API_BASE_URL") || "https://graph.facebook.com",
    apiVersion: Deno.env.get("WHATSAPP_API_VERSION") || "v18.0",
  },
  timeout: {
    default: parseInt(Deno.env.get("EDGE_FUNCTION_TIMEOUT") || "30000", 10),
  },
});
