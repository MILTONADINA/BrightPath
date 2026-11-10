import { UnprocessableEntityException } from '@nestjs/common';

/**
 * FR-013 / FR-019 / US-90.10 (BP-BLUEPRINT-0588-001): the transcript retention window and
 * the retrieval-capability lifetime are institution/owner values the specification does
 * not give. Neither has a default. An unset or invalid value refuses the dependent
 * operation with a typed code; nothing is written and no value is guessed.
 */

/** Retention window of an issued transcript artifact, in milliseconds (no default). */
export const TRANSCRIPT_RETENTION_ENV = 'TRANSCRIPT_RETENTION_MS';

/** Lifetime of one retrieval capability, in milliseconds (no default). */
export const TRANSCRIPT_RETRIEVAL_TTL_ENV = 'TRANSCRIPT_RETRIEVAL_TTL_MS';

export type TranscriptTtlEnv =
  typeof TRANSCRIPT_RETENTION_ENV | typeof TRANSCRIPT_RETRIEVAL_TTL_ENV;

/**
 * The configured value in milliseconds. Refuses (422, TRANSCRIPT.TTL.NOT_CONFIGURED)
 * when the variable is unset, blank, not a positive integer or not a safe integer.
 */
export function requiredTranscriptTtlMs(
  name: TranscriptTtlEnv,
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env[name]?.trim() ?? '';
  const value = /^[1-9][0-9]*$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value)) {
    throw new UnprocessableEntityException({
      code: 'TRANSCRIPT.TTL.NOT_CONFIGURED',
      message: `${name} must be configured as a positive integer of milliseconds; no default is assumed`,
    });
  }
  return value;
}
