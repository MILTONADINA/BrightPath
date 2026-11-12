import { createHash } from 'node:crypto';
import { UnprocessableEntityException } from '@nestjs/common';
import { ConductGateError } from './conduct-errors';

/** JSON with object keys sorted at every depth, so equal requests digest equally. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : v,
  );
}

/** Digest of what an intake asks for, so a replay can be told from a reuse. */
export function intakeRequestDigest(payload: unknown): string {
  return createHash('sha256').update(stableJson(payload)).digest('hex');
}

/** The calendar day an instant falls on in the school's time zone (YYYY-MM-DD). */
export function localDateInZone(instant: string, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Run a policy gate and turn its coded refusal into a 422 whose body carries the
 * code only. The message never includes a learner, reporter or narrative value.
 */
export function runConductGate<T>(gate: () => T): T {
  try {
    return gate();
  } catch (error) {
    if (error instanceof ConductGateError) {
      throw new UnprocessableEntityException({
        code: error.code,
        message: error.message,
      });
    }
    throw error;
  }
}
