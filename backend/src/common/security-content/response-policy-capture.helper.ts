/**
 * Feature 79 FR-011 / US-79.3 - deployed-response capture plan and report.
 *
 * Release evidence comes from the EXACT deployed CDN and application
 * responses, not from checked-in config: for each surface the capture fetches
 * a success page, a 4xx, a 5xx probe, a static asset and the service worker
 * script, evaluates each with the D2 header policy, and binds the report to
 * the deployed artifact id (INV-VERIFY-035). A capture that is missing any
 * required response kind fails. The fetcher is injected so the plan and the
 * verdict are unit-testable without a network.
 */
import {
  HeaderPolicy,
  ObservedResponse,
  ResponseKind,
  SecurityHeadersDecision,
  evaluateResponseHeaders,
} from './header-policy.helper';
import { headersDigest } from './response-policy-evidence.service';

export interface CaptureTarget {
  kind: ResponseKind;
  url: string;
  sensitive: boolean;
}

export interface CapturePlan {
  artifactId: string;
  environment: string;
  policy: HeaderPolicy;
  targets: CaptureTarget[];
}

export type Fetcher = (
  url: string,
) => Promise<{ status: number; headers: Record<string, string | string[]> }>;

export interface CaptureRecord {
  url: string;
  kind: ResponseKind;
  status: number;
  headersDigest: string;
  decision: SecurityHeadersDecision;
}

export interface CaptureReport {
  artifactId: string;
  environment: string;
  surface: HeaderPolicy['surface'];
  capturedAt: string;
  records: CaptureRecord[];
  missingKinds: ResponseKind[];
  outcome: 'pass' | 'fail';
}

export const REQUIRED_KINDS: readonly ResponseKind[] = [
  'success',
  'client_error',
  'server_error',
  'static_asset',
  'service_worker',
];

function statusMatchesKind(kind: ResponseKind, status: number): boolean {
  if (kind === 'client_error') return status >= 400 && status < 500;
  if (kind === 'server_error') return status >= 500;
  return status >= 200 && status < 300;
}

/** Fetch every target, evaluate it and produce the bound report. */
export async function captureResponsePolicy(
  plan: CapturePlan,
  fetcher: Fetcher,
  now: Date,
): Promise<CaptureReport> {
  if (!plan.artifactId.trim())
    throw new Error('A capture must name the deployed artifact');
  const records: CaptureRecord[] = [];
  for (const target of plan.targets) {
    const res = await fetcher(target.url);
    const observed: ObservedResponse = {
      ...target,
      status: res.status,
      headers: res.headers,
    };
    let decision = evaluateResponseHeaders(observed, plan.policy);
    if (!statusMatchesKind(target.kind, res.status)) {
      const violation = {
        header: ':status',
        reason: `unexpected_status_${res.status}`,
      };
      decision =
        decision.outcome === 'pass'
          ? { outcome: 'fail', violations: [violation] }
          : {
              outcome: 'fail',
              violations: [...decision.violations, violation],
            };
    }
    records.push({
      url: target.url,
      kind: target.kind,
      status: res.status,
      headersDigest: headersDigest(res.headers),
      decision,
    });
  }
  const required =
    plan.policy.surface === 'api'
      ? REQUIRED_KINDS.filter(
          (k) => k !== 'static_asset' && k !== 'service_worker',
        )
      : REQUIRED_KINDS;
  const missingKinds = required.filter(
    (k) => !records.some((r) => r.kind === k),
  );
  const outcome =
    missingKinds.length === 0 &&
    records.every((r) => r.decision.outcome === 'pass')
      ? 'pass'
      : 'fail';
  return {
    artifactId: plan.artifactId,
    environment: plan.environment,
    surface: plan.policy.surface,
    capturedAt: now.toISOString(),
    records,
    missingKinds,
    outcome,
  };
}
