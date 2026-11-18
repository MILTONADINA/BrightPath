/**
 * Feature 83 FR-001 / FR-002, US-83.1 (BP-OPS-TELEMETRY-001) - the typed
 * operational signal inventory of this release (code-reviewed, no I/O).
 *
 * Sources are LB-26 Option A only (O-74-2): Vercel runtime logs and metrics,
 * scrubbed backend error reports (after the seeded-canary pass) and synthetic
 * probe results. Metric names and label sets come from the spec's
 * Observability section; no label is an identifier and every label value set
 * is closed. Opaque tenant/user ids appear only as LB-26 log FIELDS.
 *
 * Values the spec leaves to owners stay null and keep the signal INCOMPLETE
 * (fail closed, never "ready"):
 * - retentionPolicyRef: counsel's LB-08 matrix (LB-08-RETENTION); no period is
 *   defaulted in code.
 * - residency: not named by the spec or BLUEPRINT.
 * - threshold: OPS-ALERTING-001 / OWNER-OPS-001 (open before PROFILE-R1).
 * owner is the spec's OWNER-OPS-001 (solo on-call in school hours); runbook
 * paths are PLACEHOLDER ids under docs/ops/RUNBOOKS/ (spec: "each new
 * operational failure mode gets an entry") until those files exist.
 * missingAfterSeconds = 900 is the spec's recommended missing-signal alert
 * default (15 minutes), not an owner-approved threshold.
 *
 * The inventory is reviewed when this module loads: an identifier-as-label,
 * an unbounded label, a forbidden field, a non-Option-A provider or a
 * duplicate name throws, so the process fails closed at module start.
 */
import {
  SignalDefinition,
  SignalInventoryReview,
  TELEMETRY_KINDS,
  assertSignalInventoryShape,
} from './telemetry-inventory.helper';
import { ANALYTICS_DENIAL_CODES } from './analytics-event-policy.helper';

/** Placeholder journey id: the enabled critical journeys are not enumerated in spec 83. */
export const ALL_ENABLED_JOURNEYS = 'release-profile:enabled-critical-journeys';

const OWNER = 'OWNER-OPS-001';
const runbook = (slug: string): string => `docs/ops/RUNBOOKS/${slug}.md`;
const MISSING_AFTER_SECONDS = 900;

const COMMON = {
  correlation: 'TENANT_AND_OPERATION_LOG_FIELDS',
  access: 'platform operators (OWNER-OPS-001)',
  retentionPolicyRef: null,
  residency: null,
  threshold: null,
  owner: OWNER,
  missingAfterSeconds: MISSING_AFTER_SECONDS,
} as const;

const OUTCOME_LABEL = { name: 'outcome', values: ['success', 'failure'] };

const BASE_SIGNALS: readonly SignalDefinition[] = [
  {
    ...COMMON,
    name: 'backend_request',
    journey: ALL_ENABLED_JOURNEYS,
    purpose: 'Detect failing or slow backend requests of enabled journeys',
    source: 'Vercel runtime logs (structured HTTP log line)',
    // LB-26-LOG-FIELDS: no client IP, no raw error text, no payloads.
    fields: [
      'requestId',
      'method',
      'routeTemplate',
      'status',
      'durationMs',
      'releaseSha',
      'tenantId',
      'userId',
    ],
    derivations: 'rate and p95 duration per route template over 5 minutes',
    unit: 'ms',
    labels: [
      { name: 'status_class', values: ['2xx', '3xx', '4xx', '5xx'] },
      { name: 'method', values: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
    ],
    sampling: 'every request',
    redaction: 'route template only; query strings never logged',
    provider: 'vercel-runtime-logs',
    runbook: runbook('backend-request-failures'),
  },
  {
    ...COMMON,
    name: 'backend_error_report',
    journey: ALL_ENABLED_JOURNEYS,
    purpose: 'Contain backend 5xx failures through scrubbed error reports',
    source: 'backend Sentry beforeSend allowlist (minimiseSentryEvent)',
    fields: ['exceptionClass', 'frames', 'routeTemplate', 'releaseSha'],
    derivations: 'count per exception class per release over 15 minutes',
    unit: 'count',
    labels: [{ name: 'level', values: ['error', 'warning'] }],
    sampling: 'every admitted crash diagnostic',
    redaction: 'allowlist rebuild; message, request, breadcrumbs dropped',
    provider: 'sentry-backend-scrubbed',
    runbook: runbook('backend-error-reports'),
  },
  {
    ...COMMON,
    name: 'synthetic_probe',
    journey: ALL_ENABLED_JOURNEYS,
    purpose: 'Detect an unavailable journey before a user reports it',
    source: 'synthetic probe results',
    fields: ['probe', 'durationMs', 'releaseSha'],
    derivations: 'success ratio and p95 duration over 15 minutes',
    unit: 'ms',
    labels: [OUTCOME_LABEL],
    sampling: 'every probe run',
    redaction: 'probe uses a synthetic tenant; no real subject data',
    provider: 'synthetic-probe',
    runbook: runbook('synthetic-probe-failures'),
  },
  {
    ...COMMON,
    name: 'telemetry_dropped_total',
    journey: 'telemetry.pipeline',
    purpose: 'Make dropped telemetry visible instead of silently healthy',
    source: 'Vercel runtime metrics (log-derived counter)',
    fields: ['kind'],
    derivations: 'count per kind over 15 minutes',
    unit: 'count',
    labels: [{ name: 'kind', values: [...TELEMETRY_KINDS] }],
    sampling: 'every drop',
    redaction: 'kind only',
    provider: 'vercel-runtime-metrics',
    runbook: runbook('telemetry-dropped'),
  },
  {
    ...COMMON,
    name: 'analytics_events_denied_total',
    journey: 'telemetry.pipeline',
    purpose: 'Prove analytics denials (BP-ANALYTICS-EVENT-001) at collection',
    source: 'Vercel runtime metrics (log-derived counter)',
    fields: ['reason'],
    derivations: 'count per denial reason over 15 minutes',
    unit: 'count',
    labels: [{ name: 'reason', values: [...ANALYTICS_DENIAL_CODES] }],
    sampling: 'every denial',
    redaction: 'closed denial code only',
    provider: 'vercel-runtime-metrics',
    runbook: runbook('analytics-denials'),
  },
  {
    ...COMMON,
    name: 'crash_events_scrubbed_total',
    journey: 'telemetry.pipeline',
    purpose: 'Prove crash minimisation and canary denials at the source',
    source: 'Vercel runtime metrics (log-derived counter)',
    fields: ['outcome'],
    derivations: 'count per outcome over 15 minutes',
    unit: 'count',
    labels: [{ name: 'outcome', values: ['sent', 'denied', 'dropped'] }],
    sampling: 'every crash diagnostic',
    redaction: 'outcome only',
    provider: 'vercel-runtime-metrics',
    runbook: runbook('crash-canary'),
  },
];

/** signal_missing{signal}: its label value set is the other signal names. */
const SIGNAL_MISSING: SignalDefinition = {
  ...COMMON,
  name: 'signal_missing',
  journey: 'telemetry.pipeline',
  purpose: 'A silent signal is itself an alert (FR-003)',
  source: 'Vercel runtime logs (signal health evaluation line)',
  fields: ['signal', 'owner', 'runbook'],
  derivations: 'gauge 1 while the named signal is missing',
  unit: 'state',
  labels: [{ name: 'signal', values: BASE_SIGNALS.map((s) => s.name) }],
  sampling: 'every health evaluation',
  redaction: 'signal name, owner and runbook only',
  provider: 'vercel-runtime-logs',
  runbook: runbook('signal-missing'),
};

export const TELEMETRY_SIGNAL_INVENTORY: readonly SignalDefinition[] = [
  ...BASE_SIGNALS,
  SIGNAL_MISSING,
];

/** Reviewed at module load; throws on a structural defect (fail closed). */
export const TELEMETRY_SIGNAL_REVIEW: SignalInventoryReview =
  assertSignalInventoryShape(TELEMETRY_SIGNAL_INVENTORY);
