/**
 * Feature 79 FR-011: capture the served responses, append each one to
 * response_policy_evidence and read the release verdict back from those rows.
 *
 * Fail-closed: a target that is not a plain https URL records nothing, and a
 * response with an unexpected status is recorded as a failure.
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

function assertPlainHttps(url: string): void {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error(
      'Recorded evidence needs https targets without credentials',
    );
  }
}

export async function recordResponsePolicyCapture(
  plan: CapturePlan,
  fetcher: Fetcher,
  evidence: ResponsePolicyEvidenceService,
  now: Date,
): Promise<RecordedCapture> {
  plan.targets.forEach((target) => assertPlainHttps(target.url));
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
