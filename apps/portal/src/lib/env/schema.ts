import { z } from 'zod';

/**
 * Comprehensive environment variable schema
 * Validates all required and optional environment variables
 */
export const envSchema = z.object({
  // Supabase configuration (OPTIONAL). The portal is BFF-only in every build
  // (ADR-005 rollout step 6; feature 42 FR-001): the browser holds an opaque
  // HttpOnly session and never a provider session, so a build without these
  // values MUST start (INV-SEC-074). When present they are still checked below.
  VITE_SUPABASE_URL: z.string().url('Invalid Supabase URL').optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1, 'Supabase publishable key is empty').optional(),
  VITE_SUPABASE_PROJECT_ID: z.string().min(1, 'Supabase project ID is empty').optional(),

  // Storage Encryption Key (REQUIRED in production, optional in dev)
  VITE_STORAGE_ENCRYPTION_KEY: z.string().optional(),

  // Environment flags
  MODE: z.enum(['development', 'production', 'test']).default('development'),
  DEV: z.boolean().default(false),
  PROD: z.boolean().default(false),

  // Optional configuration
  VITE_API_BASE_URL: z.string().url().optional(),
  VITE_ENV: z.string().optional(),
  VITE_APP_VERSION: z.string().optional(),
  VITE_ENABLE_AXE_AUTO: z.string().optional(),
  VITE_SANDBOX: z.string().optional(),
  VITE_RECAPTCHA_SITE_PUBLIC_KEY: z.string().optional(),
  VITE_ENABLE_WEB_VITALS: z.string().optional(),
  VITE_ANALYTICS_ENDPOINT: z.string().optional(),
  // NOTE: SMS/email provider secrets (Africa's Talking, Infobip, SendGrid,
  // Resend) are intentionally absent here. Provider credentials live ONLY on
  // the backend — a VITE_-prefixed secret is compiled into the public client
  // bundle and is trivially extractable (audit F-036).
}).refine(
  (data) => {
    // Enforce encryption key in production
    if (data.PROD && (!data.VITE_STORAGE_ENCRYPTION_KEY || data.VITE_STORAGE_ENCRYPTION_KEY.length < 32)) {
      return false;
    }
    return true;
  },
  {
    message: "VITE_STORAGE_ENCRYPTION_KEY must be at least 32 characters in production",
    path: ['VITE_STORAGE_ENCRYPTION_KEY'],
  }
).refine(
  (data) => {
    // Skip HTTPS validation in sandbox mode or when VITE_ENV is development
    const isSandbox = data.VITE_SANDBOX === 'true' || data.VITE_SANDBOX === '1';
    const isDev = data.VITE_ENV === 'development';

    // Validate Supabase URL is HTTPS in production (unless sandbox or dev mode)
    if (data.PROD && !isSandbox && !isDev && data.VITE_SUPABASE_URL && !data.VITE_SUPABASE_URL.startsWith('https://')) {
      return false;
    }
    return true;
  },
  {
    message: "VITE_SUPABASE_URL must use HTTPS in production",
    path: ['VITE_SUPABASE_URL'],
  }
).refine(
  (data) => {
    // Validate publishable key format (basic check)
    // Accept both old JWT format (eyJ...) and new format (sb_publishable_...)
    if (data.VITE_SUPABASE_PUBLISHABLE_KEY) {
      const key = data.VITE_SUPABASE_PUBLISHABLE_KEY;
      const isValidFormat = key.startsWith('eyJ') || key.startsWith('sb_publishable_');
      if (!isValidFormat) {
        return false;
      }
    }
    return true;
  },
  {
    message: "VITE_SUPABASE_PUBLISHABLE_KEY appears to be invalid (should start with eyJ or sb_publishable_)",
    path: ['VITE_SUPABASE_PUBLISHABLE_KEY'],
  }
);

export type Env = z.infer<typeof envSchema>;

/**
 * Validation result interface
 */
export interface ValidationResult {
  valid: boolean;
  missing: string[];
  errors: string[];
  warnings: string[];
}
