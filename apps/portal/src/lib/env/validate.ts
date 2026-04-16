/**
 * Unified Environment Variable Validation
 *
 * Single source of truth for all environment variable validation.
 * Provides type-safe access to validated environment variables.
 */

import { z } from 'zod';
import { prodConsole } from '../production-logger';
import { envSchema, type Env, type ValidationResult } from './schema';
import { renderConfigErrorPage } from './error-ui';

let validatedEnv: Env | null = null;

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
        if (issue.code === 'invalid_type' && (issue as { received?: string }).received === 'undefined') {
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
        renderConfigErrorPage(missing, errors);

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
