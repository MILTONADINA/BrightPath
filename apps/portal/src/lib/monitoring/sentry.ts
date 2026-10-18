/**
 * Sentry Integration
 * Error monitoring with DSN per environment, user/tenant tags, and PII scrubbing
 *
 * Initialization strategy (INV-SEC-032 — the telemetry gate is checked first):
 *  - Nothing starts unless the recorded owner decision permits Sentry AND the
 *    build explicitly enables it; a DSN alone never starts the SDK
 *  - In production (PROD=true): attempt to init if DSN is set
 *  - In staging/preview (MODE=staging|preview): init if DSN is set
 *  - In development (DEV=true): skip unless VITE_SENTRY_FORCE_DEV=true
 */

import { captureException, init, setTag, setUser, withScope } from '@sentry/browser';
import { isTelemetryPermitted } from '@/lib/telemetry/telemetry-gate';

/**
 * Initialize Sentry with environment-specific configuration.
 * Called from the gated telemetry start-up and after cookie consent.
 */
export async function initSentry(): Promise<void> {
  // INV-SEC-032: every caller passes through this single gate.
  if (!isTelemetryPermitted('sentry')) {
    return;
  }

  // Allow forced dev-mode initialisation for local debugging of Sentry itself
  const forceInDev = import.meta.env.VITE_SENTRY_FORCE_DEV === 'true';

  if (import.meta.env.DEV && !forceInDev) {
    return;
  }

  try {
    const dsn = import.meta.env.VITE_SENTRY_DSN;

    // Skip if DSN is not configured or is a placeholder
    if (!dsn || dsn.includes('***REMOVED***') || dsn.startsWith('<')) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.warn(
        '[Sentry] DSN not configured — set VITE_SENTRY_DSN to enable error tracking'
      );
      return;
    }

    // environment matches Vite's MODE: "production", "staging", "preview", "development"
    const environment = import.meta.env.MODE || 'production';

    init({
      dsn,
      environment,
      beforeSend(event, _hint) {
        // Scrub PII from events
        if (event.user) {
          // Remove email, phone, etc.
          delete event.user.email;
          delete event.user.ip_address;
          // Keep only user ID and tenant ID for correlation
          event.user = {
            id: event.user.id,
            username: event.user.username ? '[REDACTED]' : undefined,
          };
        }

        // Scrub sensitive data from contexts
        if (event.contexts) {
          Object.keys(event.contexts).forEach((key) => {
            if (typeof event.contexts[key] === 'object' && event.contexts[key] !== null) {
              const context = event.contexts[key] as Record<string, unknown>;
              if (context.email || context.phone || context.password) {
                event.contexts[key] = {
                  ...context,
                  email: '[REDACTED]',
                  phone: '[REDACTED]',
                  password: '[REDACTED]',
                };
              }
            }
          });
        }

        return event;
      },
    });
  } catch (error) {
    const { prodConsole } = await import('@/lib/production-logger');
    prodConsole.error('[Sentry] Failed to initialize:', error);
  }
}

/**
 * Set user context for Sentry
 */
export async function setSentryUser(userId: string, tenantId: string): Promise<void> {
  try {
    setUser({
      id: userId,
      // Don't include email/username for PII protection
    });

    setTag('tenant_id', tenantId);
  } catch {
    // Sentry not available, ignore
  }
}

/**
 * Clear user context
 */
export async function clearSentryUser(): Promise<void> {
  try {
    setUser(null);
  } catch {
    // Sentry not available, ignore
  }
}

/**
 * Report a React rendering failure without coupling the application shell to
 * the React SDK, tracing, feedback, or session-replay bundles.
 */
export function captureSentryException(error: Error, componentStack?: string | null): void {
  withScope((scope) => {
    if (componentStack) {
      scope.setExtras({ componentStack });
    }
    captureException(error);
  });
}
