import { ConflictException } from '@nestjs/common';
import { runActivationEvidence } from './transcript-activation-evidence.helper';
import type { CataloguedEvidenceCase } from './transcript-activation-case-catalogue.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-026 / US-90.14 (BP-BLUEPRINT-0594-001): official transcript issuance is not active
 * until every pre-activation evidence case has passed independently. The gate consults
 * the same evidence report the read endpoint returns and refuses (deny by default) while
 * any case is failed or not_evidenced, or when the report itself cannot be produced.
 * The refusal is raised before any write, so a refused issuance leaves nothing behind.
 * Unofficial and interim outputs do not pass through this gate.
 */

export const TRANSCRIPT_ACTIVATION_NOT_EVIDENCED =
  ErrorCode.TRANSCRIPT_ACTIVATION_NOT_EVIDENCED;

export type ActivationEvidenceRunner = () => Promise<{
  status: 'ready' | 'blocked';
  cases: CataloguedEvidenceCase[];
}>;

export interface ActivationBlockingCase {
  code: string;
  status: CataloguedEvidenceCase['status'];
  expected: string;
  recovery: CataloguedEvidenceCase['recovery'];
}

function refusal(blocking: ActivationBlockingCase[], reason: string) {
  return new ConflictException({
    code: TRANSCRIPT_ACTIVATION_NOT_EVIDENCED,
    message: `Official transcript issuance is not activated: ${reason}`,
    blocking,
  });
}

/**
 * Throws 409 TRANSCRIPT.ACTIVATION.NOT_EVIDENCED unless the report is `ready` AND every
 * case is `passed`. Both conditions are checked so a runner that reports `ready` with a
 * non-passed case, or an empty case list, still fails closed.
 */
export async function assertTranscriptActivationEvidenced(
  run: ActivationEvidenceRunner = runActivationEvidence,
): Promise<void> {
  let report: Awaited<ReturnType<ActivationEvidenceRunner>>;
  try {
    report = await run();
  } catch {
    throw refusal([], 'the activation evidence report could not be produced');
  }
  const blocking = report.cases
    .filter((c) => c.status !== 'passed')
    .map((c) => ({
      code: c.code,
      status: c.status,
      expected: c.expected,
      recovery: c.recovery,
    }));
  if (report.cases.length === 0) {
    throw refusal([], 'the activation evidence report has no cases');
  }
  if (report.status !== 'ready' || blocking.length > 0) {
    throw refusal(
      blocking,
      `${blocking.length} evidence case(s) are failed or not evidenced`,
    );
  }
}
