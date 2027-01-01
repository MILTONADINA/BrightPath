/**
 * Feature 79 FR-011: capture the served responses, append each one to
 * response_policy_evidence and read the release verdict back from those rows.
 *
 * Fail-closed: a deployed environment takes only plain https URLs of another
 * machine; `local` takes only this machine's loopback, so a local run is never
 * counted as deployed evidence. Credentials, query strings and fragments are
 * never stored. A refused target records nothing, and a response with an
 * unexpected status is recorded as a failure.
 */
import {
  CapturePlan,
  CaptureReport,
  Fetcher,
  captureResponsePolicy,
} from './response-policy-capture.helper';
import { ResponsePolicyEvidenceService } from './response-policy-evidence.service';

export interface RecordedCapture {
  report: CaptureReport;
  artifactPasses: boolean;
}

export const LOCAL_ENVIRONMENT = 'local';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function assertRecordable(url: string, environment: string): void {
  const parsed = new URL(url);
  const local = environment === LOCAL_ENVIRONMENT;
  const loopback = LOOPBACK_HOSTS.has(parsed.hostname);
  const scheme =
    parsed.protocol === 'https:' || (local && parsed.protocol === 'http:');
  if (
    !scheme ||
    loopback !== local ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(
      'Recorded evidence needs https URLs of a deployment, or loopback URLs under environment "local", without credentials, query or fragment',
    );
  }
}

export async function recordResponsePolicyCapture(
  plan: CapturePlan,
  fetcher: Fetcher,
  evidence: ResponsePolicyEvidenceService,
  now: Date,
): Promise<RecordedCapture> {
  plan.targets.forEach((target) =>
    assertRecordable(target.url, plan.environment),
  );
  const served: Awaited<ReturnType<Fetcher>>[] = [];
  const report = await captureResponsePolicy(
    plan,
    async (url) => {
      const response = await fetcher(url);
      served.push(response);
      return response;
    },
    now,
  );
  for (const [index, target] of plan.targets.entries()) {
    await evidence.record(
      {
        ...target,
        ...served[index],
        artifactId: plan.artifactId,
        environment: plan.environment,
        capturedAt: now,
      },
      plan.policy,
    );
  }
  return {
    report,
    artifactPasses: await evidence.artifactPasses(
      plan.artifactId,
      plan.environment,
      plan.policy.surface,
    ),
  };
}
