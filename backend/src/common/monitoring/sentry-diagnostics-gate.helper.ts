import {
  DiagnosticsEventIn,
  DiagnosticsEventOut,
  maskDiagnosticsEvent,
} from '../graph-provider-data-exchange-diagnostics-helper';
import { diagnosticsProfileStore } from './diagnostics-profile.store';
import type { CrashCaptureGate } from '../../privacy-rights/crash-diagnostic.helper';
import { scrubCrashEventDeviceStatus } from '../logger/device-status-scrub.format';

export type SentryEvent = Record<string, unknown>;

/** Structural subset of the @sentry/node init options this backend sets. */
export interface SentryInitOptions {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  sendDefaultPii: boolean;
  maxBreadcrumbs: number;
  defaultIntegrations: false;
  integrations: unknown[];
  beforeBreadcrumb: () => null;
  beforeSend: (event: SentryEvent) => SentryEvent | null;
  beforeSendTransaction: () => null;
}

/**
 * US-74.3 / FR-007..FR-010: the DSN only names a destination; it is never
 * authority to transmit. Every event passes the runtime gate (approved,
 * enabled profile for this environment, kill switch off) and is rebuilt from
 * an allowlist BEFORE provider code sends it, so credentials, bodies,
 * breadcrumbs, user/device data and attachments never leave by default.
 */
export function gateDiagnosticsEvent(
  event: DiagnosticsEventIn,
  random: () => number = Math.random,
): DiagnosticsEventOut | null {
  const decision = diagnosticsProfileStore.gate().decide();
  if (!decision.transmit) return null;
  if (random() >= decision.sampling) return null;
  return maskDiagnosticsEvent(event);
}

/**
 * Stage-3 merge of features 74, 83 and 81: an event leaves only after the
 * feature-74 diagnostics profile gate and allowlist, then the feature-83
 * crash capture gate (approved CRASH inventory, denied data classes,
 * withdrawal), then the feature-81 root/debug/device-status scrub.
 */
export function crashBeforeSend(
  gate: CrashCaptureGate,
): (event: SentryEvent) => SentryEvent | null {
  return (event) => {
    const masked = gateDiagnosticsEvent(event as DiagnosticsEventIn);
    if (!masked) return null;
    // The feature-74 allowlist drops `user` and `transaction`; the feature-83
    // minimiser keeps only a UUID user id and a route template from them
    // (feature 83 FR-010 "route template ... opaque ids"), and needs the id so
    // a consent withdrawal (US-83.4) can stop the subject's events.
    const subject: SentryEvent = { ...(masked as unknown as SentryEvent) };
    if (event.user !== undefined) subject.user = event.user;
    if (event.transaction !== undefined)
      subject.transaction = event.transaction;
    const kept = gate.filterEvent(subject);
    return kept ? scrubCrashEventDeviceStatus(kept) : null;
  };
}
