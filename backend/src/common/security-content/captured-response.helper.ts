/**
 * Feature 79 FR-011: the one verdict on a captured response, shared by the
 * capture report and the recorded evidence so they cannot disagree.
 */
import {
  HeaderPolicy,
  ObservedResponse,
  ResponseKind,
  SecurityHeadersDecision,
  evaluateResponseHeaders,
} from './header-policy.helper';

function statusMatchesKind(kind: ResponseKind, status: number): boolean {
  if (kind === 'client_error') return status >= 400 && status < 500;
  if (kind === 'server_error') return status >= 500;
  return status >= 200 && status < 300;
}

/** The verdict on a captured response: its headers and its expected status. */
export function evaluateCapturedResponse(
  response: ObservedResponse,
  policy: HeaderPolicy,
): SecurityHeadersDecision {
  const decision = evaluateResponseHeaders(response, policy);
  if (statusMatchesKind(response.kind, response.status)) return decision;
  const violations = decision.outcome === 'fail' ? decision.violations : [];
  return {
    outcome: 'fail',
    violations: [
      ...violations,
      { header: ':status', reason: `unexpected_status_${response.status}` },
    ],
  };
}
