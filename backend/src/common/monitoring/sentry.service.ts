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
import {
  DiagnosticsEventIn,
  DiagnosticsEventOut,
  maskDiagnosticsEvent,
} from '../graph-provider-data-exchange-diagnostics-helper';
import { diagnosticsProfileStore } from './diagnostics-profile.store';

type SentryEvent = DiagnosticsEventIn;

/**
 * US-74.3 / FR-007..FR-010: the DSN only names a destination; it is never
 * authority to transmit. Every event passes the runtime gate (approved,
 * enabled profile for this environment, kill switch off) and is rebuilt from
 * an allowlist BEFORE provider code sends it, so credentials, bodies,
 * breadcrumbs, user/device data and attachments never leave by default.
 */
export function gateDiagnosticsEvent(
  event: SentryEvent,
  random: () => number = Math.random,
): DiagnosticsEventOut | null {
  const decision = diagnosticsProfileStore.gate().decide();
  if (!decision.transmit) return null;
  if (random() >= decision.sampling) return null;
  return maskDiagnosticsEvent(event);
}

interface SentryScope {
  setExtras: (extras: Record<string, unknown>) => void;
}

interface SentryInitOptions {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  sendDefaultPii: boolean;
  maxBreadcrumbs: number;
  defaultIntegrations: false;
  integrations: unknown[];
  beforeBreadcrumb: () => null;
  beforeSendTransaction: () => null;
  beforeSend: (event: SentryEvent) => DiagnosticsEventOut | null;
}

// Structural type for the subset of @sentry/node we actually use. Loaded
// via dynamic require() so the app still boots when the package is absent.
interface SentryNodeModule {
  init: (opts: SentryInitOptions) => void;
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
        // FR-007: crash diagnostics only; operational tracing is a separate
        // channel and is never sent through the diagnostics provider.
        tracesSampleRate: 0,
        sendDefaultPii: false,
        maxBreadcrumbs: 0,
        // No library default integration may add request bodies, headers,
        // breadcrumbs, context lines or device data (FR-009).
        defaultIntegrations: false,
        integrations: [],
        beforeBreadcrumb: () => null,
        beforeSendTransaction: () => null,
        beforeSend: (event: SentryEvent) => gateDiagnosticsEvent(event),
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
