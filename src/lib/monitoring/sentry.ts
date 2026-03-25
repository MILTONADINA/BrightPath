/**
 * Sentry Integration
 * Error monitoring with DSN per environment, user/tenant tags, and PII scrubbing
 *
 * Initialization strategy:
 *  - In production (PROD=true): always attempt to init if DSN is set
 *  - In staging/preview (MODE=staging|preview): init if DSN is set
 *  - In development (DEV=true): skip unless VITE_SENTRY_FORCE_DEV=true
 */

/**
 * Initialize Sentry with environment-specific configuration.
 * Called from main.tsx on every non-dev build, and conditionally in dev.
 */
export async function initSentry(): Promise<void> {
  // Allow forced dev-mode initialisation for local debugging of Sentry itself
  const forceInDev = import.meta.env.VITE_SENTRY_FORCE_DEV === 'true';

  if (import.meta.env.DEV && !forceInDev) {
    return;
  }

  try {
    const Sentry = await import('@sentry/react');

    const dsn = import.meta.env.VITE_SENTRY_DSN;

    // Skip if DSN is not configured or is a placeholder
    if (!dsn || dsn.includes('your-sentry-dsn') || dsn.startsWith('<')) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.warn('[Sentry] DSN not configured — set VITE_SENTRY_DSN to enable error tracking');
      return;
    }

    // environment matches Vite's MODE: "production", "staging", "preview", "development"
    const environment = import.meta.env.MODE || 'production';

    // tracesSampleRate: 10 % in production, 100 % in non-production for easier debugging
    const tracesSampleRate = import.meta.env.PROD ? 0.1 : 1.0;

    Sentry.init({
      dsn,
      environment,
      integrations: [
        // Instruments React Router v6 navigation as Sentry transactions
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          maskAllText: true,   // PII scrubbing
          blockAllMedia: true, // PII scrubbing
        }),
      ],
      tracesSampleRate,           // 10% of transactions in prod
      replaysSessionSampleRate: 0.1,   // 10% of sessions captured
      replaysOnErrorSampleRate: 1.0,   // 100% of sessions that include an error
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
          Object.keys(event.contexts).forEach(key => {
            if (typeof event.contexts[key] === 'object' && event.contexts[key] !== null) {
              const context = event.contexts[key] as Record<string, unknown>;
              if (context.email || context.phone || context.password) {
                event.contexts[key] = { ...context, email: '[REDACTED]', phone: '[REDACTED]', password: '[REDACTED]' };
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
    const Sentry = await import('@sentry/react');
    Sentry.setUser({
      id: userId,
      // Don't include email/username for PII protection
    });

    Sentry.setTag('tenant_id', tenantId);
  } catch (_error) {
    // Sentry not available, ignore
  }
}

/**
 * Clear user context
 */
export async function clearSentryUser(): Promise<void> {
  try {
    const Sentry = await import('@sentry/react');
    Sentry.setUser(null);
  } catch (_error) {
    // Sentry not available, ignore
  }
}

