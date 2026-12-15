import { Logger } from '@nestjs/common';
import { STEP_UP_NOT_CONSUMED } from './release-authority-admission-run.helper';
import type { AdmissionOutcome } from './release-authority-admission-write.helper';

/**
 * INV-SEC-263: an admission refusal reaches the operator as the one typed
 * control refusal, never as the control-plane-unavailable 503.
 *
 * The admission store refuses with a `findings` list, while the control
 * transport maps only a `REFUSED` outcome that carries a `code`; anything else
 * becomes `RELEASE_AUTHORITY_UNAVAILABLE`. Without this mapping a manifest the
 * boot installation had already admitted, or one that failed verification,
 * answered "unavailable", wrote no log line and left the cause unrecoverable.
 * The findings stay on the server log as closed tokens (no digest, identifier
 * or operation name); the response carries only the registered refusal code.
 */
export const ADMISSION_REFUSED = 'ADMISSION_REFUSED';

const logger = new Logger('ReleaseAuthorityAdmission');
const TOKEN = /^[A-Z][A-Z0-9_]{0,63}$/;

/** Closed, sorted, de-duplicated finding tokens; never a raw finding value. */
export function admissionFindingTokens(findings: readonly unknown[]): string {
  const tokens = findings.map((finding) => {
    const head = typeof finding === 'string' ? finding.split(':', 1)[0] : '';
    return TOKEN.test(head) ? head : 'OTHER';
  });
  return [...new Set(tokens)].sort().join(',') || 'NONE';
}

export type ControlAdmissionOutcome =
  | Exclude<AdmissionOutcome, { outcome: 'REFUSED' }>
  | { outcome: 'REFUSED'; code: string };

/** Maps an admission store outcome onto the control transport's outcome. */
export function controlAdmissionOutcome(
  out: AdmissionOutcome,
): ControlAdmissionOutcome {
  if (out.outcome !== 'REFUSED') return out;
  // An unspent bound step-up is the registered session refusal (ruling R1).
  if (out.findings.includes(STEP_UP_NOT_CONSUMED))
    return { outcome: 'REFUSED', code: STEP_UP_NOT_CONSUMED };
  logger.warn(
    `release_authority_admission_refused findings=${admissionFindingTokens(out.findings)}`,
  );
  return { outcome: 'REFUSED', code: ADMISSION_REFUSED };
}
