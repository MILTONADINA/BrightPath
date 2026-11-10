import { createHmac } from 'crypto';
import { HttpException, Logger } from '@nestjs/common';
import type { AuditLogParams } from '../audit/audit-log.types';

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

/** The single audit write a ceremony needs; AuditService.logAwait satisfies it. */
export interface CeremonyAuditWriter {
  logAwait(params: AuditLogParams): Promise<void>;
}

/** Tenant and subject of a ceremony, known once the caller is authenticated. */
export interface CeremonyScope {
  tenantId: string | null;
  userId: string;
}

/** Keyed digest of the subject: the audit row never stores the raw user id. */
export function ceremonySubjectHash(userId: string, key: string): string {
  return createHmac('sha256', key)
    .update('bff-ceremony-subject')
    .update('\u0000')
    .update(userId)
    .digest('hex');
}

/**
 * Logs every ceremony decision and, once the tenant is bound, also writes one
 * audit row through AuditService. The row holds the event, the outcome and a
 * keyed subject hash in `changes`, never an address, token, code, password,
 * raw user id or provider body. audit_logs.tenant_id is NOT NULL, so events
 * before identity is proven stay log-only.
 */
export class CeremonyAudit {
  constructor(
    private readonly writer: CeremonyAuditWriter | null = null,
    private readonly subjectKey: () => string | undefined = () =>
      process.env.ENCRYPTION_KEY,
  ) {}

  async run<T>(
    event: CeremonyEvent,
    body: (bind: (scope: CeremonyScope) => void) => Promise<T>,
  ): Promise<T> {
    const slot: { scope: CeremonyScope | null } = { scope: null };
    const bind = (scope: CeremonyScope) => {
      slot.scope = scope;
    };
    try {
      const result = await body(bind);
      recordCeremony(event, 'accepted');
      await this.write(event, 'accepted', slot.scope);
      return result;
    } catch (error) {
      const outcome = ceremonyOutcomeOf(error);
      recordCeremony(event, outcome);
      await this.write(event, outcome, slot.scope);
      throw error;
    }
  }

  private async write(
    event: CeremonyEvent,
    outcome: CeremonyOutcome,
    scope: CeremonyScope | null,
  ): Promise<void> {
    if (!this.writer || !scope?.tenantId) return;
    const key = this.subjectKey();
    if (!key) {
      logger.warn(`ceremony=${event} audit=skipped reason=no-subject-key`);
      return;
    }
    try {
      await this.writer.logAwait({
        tenantId: scope.tenantId,
        userId: null,
        action: 'UPDATE',
        resourceType: 'auth_ceremony',
        changes: {
          event,
          outcome,
          subject: ceremonySubjectHash(scope.userId, key),
        },
      });
    } catch {
      logger.warn(`ceremony=${event} audit=failed`);
    }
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
