/**
 * Sentry Node.js integration for the BrightPath backend (feature 83 FR-010 /
 * FR-011, US-83.4, BP-CRASH-EVENT-001).
 *
 * Crash diagnostics leave the process only when ALL hold: SENTRY_DSN is set
 * (removing it is the kill switch, LB-26), the release manifest carries an
 * APPROVED CRASH inventory of its own (an operational approval is never
 * borrowed), the payload carries no denied data class, and the subject has
 * not withdrawn (CrashCaptureGate). Every event is rebuilt from the
 * minimiseSentryEvent field allowlist; breadcrumbs, transactions, traces and
 * replay are never sent. If @sentry/node is absent the service degrades.
 */
import {
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  CrashCaptureGate,
  CrashCountOutcome,
  PendingCrash,
} from '../../privacy-rights/crash-diagnostic.helper';
import { TelemetryInventory } from '../../privacy-rights/telemetry-inventory.helper';
import {
  TELEMETRY_INVENTORIES,
  TELEMETRY_RELEASE_MANIFEST,
} from '../../privacy-rights/telemetry-release-manifest';
import { scrubCrashEventDeviceStatus } from '../logger/device-status-scrub.format';

type SentryEvent = Record<string, unknown>;

interface SentryScope {
  setTag: (key: string, value: string) => void;
}

interface SentryInitOptions {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  sendDefaultPii: boolean;
  maxBreadcrumbs: number;
  integrations: unknown[];
  beforeBreadcrumb: () => null;
  beforeSend: (event: SentryEvent) => SentryEvent | null;
  beforeSendTransaction: () => null;
}

// Structural subset of @sentry/node, loaded via require() so boot never fails.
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
  private readonly gate: CrashCaptureGate;
  private sentry: SentryNodeModule | null = null;
  private initialised = false;

  constructor(
    @Optional()
    @Inject(TELEMETRY_INVENTORIES)
    inventories?: readonly TelemetryInventory[],
  ) {
    this.gate = new CrashCaptureGate(
      inventories ?? TELEMETRY_RELEASE_MANIFEST,
      (outcome, n) => this.count(outcome, n),
    );
  }

  async onModuleInit() {
    await this.init();
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async init(): Promise<void> {
    const dsn = process.env.SENTRY_DSN;
    if (!dsn || dsn.includes('***REMOVED***') || dsn.startsWith('<')) {
      this.logger.warn('SENTRY_DSN not configured; crash diagnostics off.');
      return;
    }
    if (!this.gate.crashAdmitted()) {
      this.logger.warn(
        'Crash diagnostics off: no approved CRASH inventory (FR-011).',
      );
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const SentryNode = require('@sentry/node') as SentryNodeModule;
      const environment = process.env.NODE_ENV ?? 'development';
      SentryNode.init({
        dsn,
        environment,
        tracesSampleRate: 0,
        sendDefaultPii: false,
        maxBreadcrumbs: 0,
        // Request isolation only (per-request scope); no spans are traced.
        integrations: [SentryNode.httpIntegration({ tracing: false })],
        beforeBreadcrumb: () => null,
        // Feature 81 FR-006: drop root/debug/device-status fields after the gate.
        beforeSend: (event: SentryEvent) => {
          const kept = this.gate.filterEvent(event);
          return kept ? scrubCrashEventDeviceStatus(kept) : null;
        },
        beforeSendTransaction: () => null,
      });
      this.sentry = SentryNode;
      this.initialised = true;
      this.logger.log(`Crash diagnostics on, environment: ${environment}`);
      for (const item of this.gate.takeReplay()) this.send(item);
    } catch (err) {
      this.logger.warn(
        `Sentry could not be initialised (${(err as Error).name}).`,
      );
    }
  }

  /**
   * Capture an exception. Extras contribute field NAMES to the canary check
   * and an opaque requestId tag only; their values never reach the SDK.
   * Captures before init completes are held (bounded) and replayed through
   * the same gate.
   */
  captureException(
    exception: unknown,
    extras?: Record<string, unknown>,
    subjectId?: string,
  ): void {
    if (!this.gate.crashAdmitted()) return;
    const item = this.gate.toPending(exception, extras, subjectId);
    if (!this.sentry || !this.initialised) return this.gate.hold(item);
    this.send(item);
  }

  /**
   * FR-011 / US-83.4 consent-withdrawal hook: the subject's future crashes are
   * refused and its queued crash replay drops immediately. Returns the count
   * of dropped queued captures.
   */
  onConsentWithdrawn(subjectId: string): number {
    return this.gate.withdraw(subjectId);
  }

  setUser(userId: string, tenantId?: string): void {
    if (!this.sentry || !this.initialised) return;
    try {
      this.sentry.setUser({ id: userId });
      if (tenantId) this.sentry.setTag('tenant_id', tenantId);
    } catch {
      // Never let Sentry errors crash the app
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

  get pendingCount(): number {
    return this.gate.pendingCount;
  }

  private send(item: PendingCrash): void {
    if (!this.gate.sendAdmitted(item)) return;
    const sentry = this.sentry as SentryNodeModule;
    const requestId = item.requestId;
    try {
      if (requestId === null) return sentry.captureException(item.exception);
      sentry.withScope((scope) => {
        scope.setTag('request_id', requestId);
        sentry.captureException(item.exception);
      });
    } catch {
      // Never let Sentry errors crash the app
    }
  }

  /** crash_events_scrubbed_total{outcome}: bounded log-derived counter. */
  private count(outcome: CrashCountOutcome, value: number): void {
    this.logger.log(
      JSON.stringify({ metric: 'crash_events_scrubbed_total', outcome, value }),
    );
  }
}
