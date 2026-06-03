/**
 * Validation schemas for integration settings
 */

import { z } from 'zod';

export const mpesaConfigSchema = z.object({
  shortcode: z.string()
    .min(6, 'Business shortcode must be at least 6 characters')
    .max(20, 'Business shortcode must be less than 20 characters')
    .regex(/^[0-9]+$/, 'Business shortcode must contain only numbers'),
  consumer_key: z.string()
    .min(20, 'Consumer key must be at least 20 characters')
    .max(100, 'Consumer key must be less than 100 characters'),
  consumer_secret: z.string()
    .min(20, 'Consumer secret must be at least 20 characters')
    .max(100, 'Consumer secret must be less than 100 characters'),
  passkey: z.string()
    .min(10, 'Passkey must be at least 10 characters')
    .max(100, 'Passkey must be less than 100 characters'),
  is_sandbox: z.boolean(),
});

export const smsConfigSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username must be less than 50 characters'),
  api_key: z.string()
    .min(10, 'API key must be at least 10 characters')
    .max(100, 'API key must be less than 100 characters'),
  sender_id: z.string()
    .min(1, 'Sender ID is required')
    .max(11, 'Sender ID must be 11 characters or less')
    .regex(/^[A-Z0-9]+$/, 'Sender ID must contain only uppercase letters and numbers'),
  is_sandbox: z.boolean(),
});

export const whatsappConfigSchema = z.object({
  phone_number_id: z.string()
    .min(10, 'Phone number ID must be at least 10 characters')
    .max(50, 'Phone number ID must be less than 50 characters')
    .regex(/^[0-9]+$/, 'Phone number ID must contain only numbers'),
  business_account_id: z.string()
    .max(50, 'Business account ID must be less than 50 characters')
    .optional(),
  access_token: z.string()
    .min(50, 'Access token must be at least 50 characters')
    .max(500, 'Access token must be less than 500 characters'),
  webhook_verify_token: z.string()
    .max(100, 'Webhook verify token must be less than 100 characters')
    .optional(),
  is_sandbox: z.boolean(),
});

export type MpesaConfig = z.infer<typeof mpesaConfigSchema>;
export type SmsConfig = z.infer<typeof smsConfigSchema>;
export type WhatsAppConfig = z.infer<typeof whatsappConfigSchema>;
