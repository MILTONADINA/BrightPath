import { HttpException, Logger } from '@nestjs/common';

const logger = new Logger('BffCeremonyAudit');

export type CeremonyEvent =
  | 'setup.complete'
  | 'recovery.request'
  | 'recovery.complete'
  | 'mfa.enroll'
  | 'mfa.challenge'
  | 'mfa.remove'
  | 'session.elevate';

export type CeremonyOutcome =
  'accepted' | 'refused' | 'denied' | 'limited' | 'unavailable';

/** Coarse outcome of a ceremony failure, from its HTTP status only. */
export function ceremonyOutcomeOf(error: unknown): CeremonyOutcome {
  if (!(error instanceof HttpException)) return 'unavailable';
  const status = error.getStatus();
  if (status === 429) return 'limited';
  if (status === 503) return 'unavailable';
  if (status === 401 || status === 403) return 'denied';
  return 'refused';
}

/**
 * One coded line per ceremony decision (CLAUDE.md rule 8). The line carries the
 * event and outcome only: never an address, token, code, password, user id or
 * the provider's response body.
 */
export function recordCeremony(
  event: CeremonyEvent,
  outcome: CeremonyOutcome,
): void {
  const line = `ceremony=${event} outcome=${outcome}`;
  if (outcome === 'accepted') logger.log(line);
  else logger.warn(line);
}

/** Runs one ceremony step and records exactly one line for its outcome. */
export async function audited<T>(
  event: CeremonyEvent,
  run: () => Promise<T>,
): Promise<T> {
  try {
    const result = await run();
    recordCeremony(event, 'accepted');
    return result;
  } catch (error) {
    recordCeremony(event, ceremonyOutcomeOf(error));
    throw error;
  }
}

/** Method decorator form of {@link audited} for pass-through ceremony methods. */
export function Audited(event: CeremonyEvent) {
  return (
    _target: object,
    _key: string | symbol,
    descriptor: PropertyDescriptor,
  ): PropertyDescriptor => {
    const original = descriptor.value as (
      ...args: unknown[]
    ) => Promise<unknown>;
    descriptor.value = function (this: unknown, ...args: unknown[]) {
      return audited(event, () => original.apply(this, args));
    };
    return descriptor;
  };
}
