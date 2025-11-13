/**
 * Sentry Integration
 * Error monitoring with DSN per environment, user/tenant tags, and PII scrubbing
 */

interface SentryConfig {
  dsn: string;
  environment: string;
  enabled: boolean;
}

/**
 * Initialize Sentry with environment-specific configuration
 */
export async function initSentry(): Promise<void> {
  // Only initialize in production
  if (import.meta.env.DEV) {
    return;
  }

  try {
    const Sentry = await import('@sentry/react');

    const dsn = import.meta.env.VITE_SENTRY_DSN;
    
    // Skip if DSN is not configured or is a placeholder
    if (!dsn || dsn.includes('your-sentry-dsn') || dsn.startsWith('<')) {
      if (import.meta.env.DEV) {
        const { prodConsole } = await import('@/lib/production-logger');
        prodConsole.warn('[Sentry] DSN not configured, skipping initialization');
      }
      return;
    }

    const environment = import.meta.env.MODE || 'production';

    Sentry.init({
      dsn,
      environment,
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          maskAllText: true, // PII scrubbing
          blockAllMedia: true, // PII scrubbing
        }),
      ],
      tracesSampleRate: 0.1, // 10% of transactions
      replaysSessionSampleRate: 0.1, // 10% of sessions
      replaysOnErrorSampleRate: 1.0, // 100% of error sessions
      beforeSend(event, hint) {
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
  } catch (error) {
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
  } catch (error) {
    // Sentry not available, ignore
  }
}

