/**
 * Sentry Node.js Integration for BrightPath Backend
 *
 * This service wraps @sentry/node so the rest of the application never
 * hard-depends on it. If the package is not installed or the DSN is missing
 * the service degrades silently — nothing crashes.
 *
 * Install (when ready to enable):
 *   cd backend && npm install @sentry/node @sentry/profiling-node
 *
 * Required env var:
 *   SENTRY_DSN=https://xxxx@oXXX.ingest.sentry.io/XXX
 */

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { scrubCrashEventDeviceStatus } from '../logger/device-status-scrub.format';

interface SentryEvent {
  user?: { ip_address?: string; email?: string };
}

interface SentryScope {
  setExtras: (extras: Record<string, unknown>) => void;
}

interface SentryInitOptions {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  integrations: unknown[];
  beforeSend: (event: SentryEvent) => SentryEvent;
}

// Structural type for the subset of @sentry/node we actually use. Loaded
// via dynamic require() so the app still boots when the package is absent.
interface SentryNodeModule {
  init: (opts: SentryInitOptions) => void;
  httpIntegration: (opts: { tracing: boolean }) => unknown;
  captureException: (exception: unknown) => void;
  withScope: (cb: (scope: SentryScope) => void) => void;
  setUser: (user: { id: string } | null) => void;
  setTag: (key: string, value: string) => void;
}

@Injectable()
export class SentryService implements OnModuleInit {
  private readonly logger = new Logger(SentryService.name);
  private sentry: SentryNodeModule | null = null;
  private initialised = false;

  async onModuleInit() {
    await this.init();
  }

  // `init` is conceptually async: today the body's only awaits are inside
  // the dynamic require() pathway, but the SentryNode.init API call is
  // expected to become async in @sentry/node v9. Keeping the signature
  // async preserves the API contract callers rely on.
  // eslint-disable-next-line @typescript-eslint/require-await
  async init(): Promise<void> {
    const dsn = process.env.SENTRY_DSN;

    if (!dsn || dsn.includes('***REMOVED***') || dsn.startsWith('<')) {
      this.logger.warn(
        'SENTRY_DSN not configured — error tracking disabled. ' +
          'Set SENTRY_DSN to enable Sentry on the backend.',
      );
      return;
    }

    try {
      // Dynamic require so the app starts even when @sentry/node is not installed
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const SentryNode = require('@sentry/node') as SentryNodeModule;

      const environment = process.env.NODE_ENV ?? 'development';

      SentryNode.init({
        dsn,
        environment,
        // 10 % of transactions captured in production; 100 % elsewhere
        tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
        // Attach the request URL and user agent to all events
        integrations: [SentryNode.httpIntegration({ tracing: true })],
        beforeSend(event: SentryEvent) {
          // Strip PII: remove IP addresses from user context
          if (event.user) {
            delete event.user.ip_address;
            delete event.user.email;
          }
          // Feature 81 FR-006: drop root/debug/device-status fields.
          return scrubCrashEventDeviceStatus(event);
        },
      });

      this.sentry = SentryNode;
      this.initialised = true;

      this.logger.log(
        `Sentry initialised — environment: ${environment}, DSN: ${dsn.slice(0, 20)}...`,
      );
    } catch (err) {
      // @sentry/node not installed — warn once, then continue normally
      this.logger.warn(
        `Sentry could not be initialised (${(err as Error).message}). ` +
          'Run: cd backend && npm install @sentry/node',
      );
    }
  }

  /**
   * Capture an exception and send it to Sentry.
   * Safe to call even when Sentry is not initialised.
   */
  captureException(exception: unknown, extras?: Record<string, unknown>): void {
    if (!this.sentry || !this.initialised) return;

    try {
      if (extras && Object.keys(extras).length > 0) {
        this.sentry.withScope((scope: SentryScope) => {
          scope.setExtras(extras);
          this.sentry!.captureException(exception);
        });
      } else {
        this.sentry.captureException(exception);
      }
    } catch {
      // Never let Sentry errors crash the app
    }
  }

  /**
   * Attach user/tenant context to the current Sentry scope.
   * Call this after authentication succeeds.
   */
  setUser(userId: string, tenantId?: string): void {
    if (!this.sentry || !this.initialised) return;
    try {
      this.sentry.setUser({ id: userId });
      if (tenantId) this.sentry.setTag('tenant_id', tenantId);
    } catch {
      // Ignore
    }
  }

  clearUser(): void {
    if (!this.sentry || !this.initialised) return;
    try {
      this.sentry.setUser(null);
    } catch {
      // Ignore
    }
  }

  get isInitialised(): boolean {
    return this.initialised;
  }
}
