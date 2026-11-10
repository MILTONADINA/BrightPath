import { createHmac, timingSafeEqual } from 'crypto';
import type { ProviderEvidence } from './payroll-payment';

/**
 * Sandbox provider evidence (FR-029). The sandbox adapter authenticates a
 * per-batch statement with an HMAC over batchId|evidenceRef|environment. The
 * key comes from the sandbox environment only. An absent key, a bad signature
 * or a non-matching environment all yield unauthenticated evidence, so an
 * unsigned callback can never mark acceptance.
 */
export const PAYROLL_SANDBOX_EVIDENCE_KEY = 'PAYROLL_SANDBOX_EVIDENCE_KEY';

export interface SandboxEvidenceStatement {
  batchId: string;
  evidenceRef: string;
  environment: 'SANDBOX' | 'LIVE';
  signature: string;
}

export function sandboxEvidenceSignature(
  key: string,
  statement: Omit<SandboxEvidenceStatement, 'signature'>,
): string {
  return createHmac('sha256', key)
    .update(
      `${statement.batchId}|${statement.evidenceRef}|${statement.environment}`,
    )
    .digest('hex');
}

export function verifySandboxEvidence(
  statement: SandboxEvidenceStatement,
  env: NodeJS.ProcessEnv,
): ProviderEvidence {
  const base = {
    environment: statement.environment,
    evidenceRef: statement.evidenceRef,
  };
  const key = env[PAYROLL_SANDBOX_EVIDENCE_KEY];
  if (!key) return { ...base, authenticated: false };
  const expected = Buffer.from(sandboxEvidenceSignature(key, statement), 'hex');
  const given = Buffer.from(statement.signature, 'hex');
  const authenticated =
    given.length === expected.length && timingSafeEqual(given, expected);
  return { ...base, authenticated };
}
