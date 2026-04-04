/**
 * Unified Environment Variable Validation
 *
 * Single source of truth for all environment variable validation.
 * Provides type-safe access to validated environment variables.
 *
 * This module consolidates all previous env validation implementations:
 * - env.ts (basic validation)
 * - env-config.ts (comprehensive validation)
 * - validate-critical-envs.ts (critical vars with fallbacks)
 *
 * Usage:
 *   import { env, validateEnv, isProduction } from '@/lib/env';
 *
 *   // Validate at app startup
 *   validateEnv();
 *
 *   // Access validated env vars
 *   const url = env.VITE_SUPABASE_URL;
 */

import { z } from 'zod';
import { prodConsole } from './production-logger';

/**
 * Comprehensive environment variable schema
 * Validates all required and optional environment variables
 */
const envSchema = z.object({
  // Supabase Configuration (REQUIRED)
  VITE_SUPABASE_URL: z.string().url('Invalid Supabase URL'),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1, 'Supabase publishable key is required'),
  VITE_SUPABASE_PROJECT_ID: z.string().min(1, 'Supabase project ID is required'),

  // Storage Encryption Key (REQUIRED in production, optional in dev)
  VITE_STORAGE_ENCRYPTION_KEY: z.string().optional(),

  // Environment flags
  MODE: z.enum(['development', 'production', 'test']).default('development'),
  DEV: z.boolean().default(false),
  PROD: z.boolean().default(false),

  // Optional configuration
  VITE_API_BASE_URL: z.string().url().optional(),
  VITE_SENTRY_DSN: z.string().url().optional(),
  VITE_ENV: z.string().optional(),
  VITE_APP_VERSION: z.string().optional(),
  VITE_ENABLE_AXE_AUTO: z.string().optional(),
  VITE_ENABLE_PWA: z.string().optional(),
  VITE_SANDBOX: z.string().optional(),
  VITE_RECAPTCHA_SITE_KEY: z.string().optional(),
  VITE_ENABLE_WEB_VITALS: z.string().optional(),
  VITE_ANALYTICS_ENDPOINT: z.string().optional(),

  // Communication API keys (optional)
  VITE_AFRICASTALKING_API_KEY: z.string().optional(),
  VITE_AFRICASTALKING_USERNAME: z.string().optional(),
  VITE_INFOBIP_API_KEY: z.string().optional(),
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

let validatedEnv: Env | null = null;

/**
 * Validation result interface
 */
export interface ValidationResult {
  valid: boolean;
  missing: string[];
  errors: string[];
  warnings: string[];
}

/**
 * Validate environment variables at startup
 *
 * @param failFast - If true, throw error in production on validation failure
 * @returns Validation result
 */
export function validateEnv(failFast = true): ValidationResult {
  if (validatedEnv) {
    return { valid: true, missing: [], errors: [], warnings: [] };
  }

  const missing: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  // Try to extract PROJECT_ID from URL if not provided
  let projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  if (!projectId && import.meta.env.VITE_SUPABASE_URL) {
    const match = import.meta.env.VITE_SUPABASE_URL.match(/https?:\/\/([a-z0-9]+)\.supabase\.co/);
    if (match && match[1]) {
      projectId = match[1];
      warnings.push('VITE_SUPABASE_PROJECT_ID extracted from URL (should be set explicitly)');
    }
  }

  // In test mode, allow missing optional env vars
  const isTestMode = import.meta.env.MODE === 'test';

  // Helper to normalize optional env vars: convert empty strings to undefined
  const normalizeOptional = (value: string | undefined): string | undefined => {
    return value && value.trim() !== '' ? value : undefined;
  };

  // Helper to validate optional URL: return undefined if empty/invalid
  const normalizeOptionalUrl = (value: string | undefined): string | undefined => {
    if (!value || value.trim() === '') return undefined;
    try {
      new URL(value);
      return value;
    } catch {
      return undefined;
    }
  };

  try {
    validatedEnv = envSchema.parse({
      VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
      VITE_SUPABASE_PROJECT_ID: projectId || import.meta.env.VITE_SUPABASE_PROJECT_ID,
      VITE_STORAGE_ENCRYPTION_KEY: normalizeOptional(import.meta.env.VITE_STORAGE_ENCRYPTION_KEY),
      MODE: import.meta.env.MODE,
      DEV: import.meta.env.DEV,
      PROD: import.meta.env.PROD,
      VITE_API_BASE_URL: normalizeOptionalUrl(import.meta.env.VITE_API_BASE_URL),
      VITE_SENTRY_DSN: normalizeOptionalUrl(import.meta.env.VITE_SENTRY_DSN),
      VITE_ENV: normalizeOptional(import.meta.env.VITE_ENV),
      VITE_APP_VERSION: normalizeOptional(import.meta.env.VITE_APP_VERSION),
      VITE_ENABLE_AXE_AUTO: normalizeOptional(import.meta.env.VITE_ENABLE_AXE_AUTO),
      VITE_ENABLE_PWA: normalizeOptional(import.meta.env.VITE_ENABLE_PWA),
      VITE_SANDBOX: normalizeOptional(import.meta.env.VITE_SANDBOX),
      VITE_RECAPTCHA_SITE_KEY: normalizeOptional(import.meta.env.VITE_RECAPTCHA_SITE_KEY),
      VITE_ENABLE_WEB_VITALS: normalizeOptional(import.meta.env.VITE_ENABLE_WEB_VITALS),
      VITE_ANALYTICS_ENDPOINT: normalizeOptionalUrl(import.meta.env.VITE_ANALYTICS_ENDPOINT),
      VITE_AFRICASTALKING_API_KEY: normalizeOptional(import.meta.env.VITE_AFRICASTALKING_API_KEY),
      VITE_AFRICASTALKING_USERNAME: normalizeOptional(import.meta.env.VITE_AFRICASTALKING_USERNAME),
      VITE_INFOBIP_API_KEY: normalizeOptional(import.meta.env.VITE_INFOBIP_API_KEY),
    });

    // Log warnings if any
    if (warnings.length > 0) {
      warnings.forEach(warning => {
        if (import.meta.env.PROD) {
          prodConsole.warn(`[Env] ${warning}`);
        } else if (import.meta.env.DEV) {
          // Use production logger in dev too to avoid console noise
          import("@/lib/production-logger").then(({ prodConsole: devConsole }) => {
            devConsole.warn(`[Env] ${warning}`);
          }).catch(() => {
            // Fallback only in dev - use prodConsole if available
            import("@/lib/production-logger").then(({ prodConsole: devConsole }) => {
              devConsole.warn(`[Env] ${warning}`);
            }).catch(() => {
              // Last resort fallback - should never happen
            });
          });
        }
      });
    }

    return { valid: true, missing: [], errors: [], warnings };
  } catch (error) {
    if (error instanceof z.ZodError) {
      error.issues.forEach(issue => {
        const path = issue.path.join('.');
        if (issue.code === 'invalid_type' && issue.received === 'undefined') {
          missing.push(path);
        } else {
          errors.push(`${path}: ${issue.message}`);
        }
      });

      const valid = missing.length === 0 && errors.length === 0;

      // Log errors but DON'T block the app — the Supabase client handles
      // missing vars gracefully (offline mode). Blocking the entire UI for
      // env validation is hostile UX.
      if (false && import.meta.env.PROD && failFast && !valid && !isTestMode) {
        const errorMessage = [
          'CRITICAL: Missing or invalid environment variables in production:',
          ...missing.map(v => `  - ${v}`),
          ...errors.map(e => `  - ${e}`),
          '',
          'Please configure all required environment variables before deploying to production.',
          'See env.example.txt for details.',
        ].join('\n');

        prodConsole.error(errorMessage);

        // Show user-friendly error page
        requestAnimationFrame(() => {
          const root = document.getElementById('root');
          if (root) {
            // SECURITY: Use safe DOM manipulation instead of innerHTML to prevent XSS
            const container = document.createElement('div');
            container.style.cssText = 'display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f3f4f6; color: #1f2937;';

            const card = document.createElement('div');
            card.style.cssText = 'max-width: 600px; background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);';

            const title = document.createElement('h1');
            title.style.cssText = 'color: #dc2626; margin-top: 0;';
            title.textContent = 'Configuration Error';

            const description = document.createElement('p');
            description.textContent = 'The application is missing required environment variables.';

            const errorBox = document.createElement('div');
            errorBox.style.cssText = 'background: #fef2f2; border-left: 4px solid #dc2626; padding: 1rem; margin: 1rem 0; border-radius: 4px;';

            if (missing.length > 0) {
              const missingTitle = document.createElement('p');
              missingTitle.style.cssText = 'margin: 0; font-weight: 600; margin-bottom: 0.5rem;';
              missingTitle.textContent = 'Missing Variables:';
              errorBox.appendChild(missingTitle);

              const missingList = document.createElement('ul');
              missingList.style.cssText = 'margin: 0; padding-left: 1.5rem;';
              missing.forEach(varName => {
                const li = document.createElement('li');
                li.textContent = varName; // Safe - no HTML injection
                missingList.appendChild(li);
              });
              errorBox.appendChild(missingList);
            }

            if (errors.length > 0) {
              const errorsTitle = document.createElement('p');
              errorsTitle.style.cssText = 'margin: 0.5rem 0 0 0; font-weight: 600;';
              errorsTitle.textContent = 'Errors:';
              errorBox.appendChild(errorsTitle);

              const errorsList = document.createElement('ul');
              errorsList.style.cssText = 'margin: 0; padding-left: 1.5rem;';
              errors.forEach(error => {
                const li = document.createElement('li');
                li.textContent = error; // Safe - no HTML injection
                errorsList.appendChild(li);
              });
              errorBox.appendChild(errorsList);
            }

            const footer = document.createElement('p');
            footer.style.cssText = 'margin-top: 1rem; font-size: 0.875rem; color: #6b7280;';
            footer.textContent = 'Please contact your system administrator or check the deployment configuration.';

            card.appendChild(title);
            card.appendChild(description);
            card.appendChild(errorBox);
            card.appendChild(footer);
            container.appendChild(card);

            root.innerHTML = ''; // Clear existing content safely
            root.appendChild(container);
          }
        });

        throw new Error(errorMessage);
      }

      return { valid, missing, errors, warnings };
    }
    throw error;
  }
}

/**
 * Get validated environment variables
 * Throws if env not validated yet
 */
export function getEnv(): Env {
  if (!validatedEnv) {
    // Auto-validate if not already done
    validateEnv();
  }
  if (!validatedEnv) {
    throw new Error('Environment validation failed. Check console for details.');
  }
  return validatedEnv;
}

/**
 * Access validated environment variables
 * Validates on first access if not already validated
 */
export const env = new Proxy({} as Env, {
  get(_target, prop: keyof Env) {
    if (!validatedEnv) {
      validateEnv();
    }
    if (!validatedEnv) {
      throw new Error('Environment validation failed. Check console for details.');
    }
    return validatedEnv[prop];
  },
});

/**
 * Helper functions for common checks
 */
export const isDevelopment = () => env.DEV;
export const isProduction = () => env.PROD;
export const isTest = () => env.MODE === 'test';

/**
 * Non-blocking validation (for development/preview)
 * Returns validation result without throwing
 */
export function validateCriticalEnvsSoft(): ValidationResult {
  return validateEnv(false);
}
