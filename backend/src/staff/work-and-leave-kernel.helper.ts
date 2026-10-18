import { readShifts } from './work-and-leave-json.helper';
import { Logger } from '@nestjs/common';
import type { Prisma, work_schedule_versions } from '@prisma/client';
import { type AppRole } from '../auth/app-roles';
import { managedLeaves } from '../common/leaf-scope.helper';
import {
  fromDbDate,
  replayOnRace,
  WL_CODES,
  type ScheduleVersionView,
  type WlSignal,
} from '../common/graph-work-and-leave-policy-helper';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertHrAdmitted,
  translateWorkLeaveError,
  WorkLeaveException,
  type Refusals,
  type WlActor,
} from './dto/work-and-leave.dto';

/**
 * Shared kernel of the staff work, time and leave helpers (feature 43,
 * BPA-WORK-AND-LEAVE): fail-closed admission, the caller's leaf scope, the
 * single not-found answer, replay by intent, the audit fact written in the
 * effect's own transaction, and the translation of refusals into the HTTP
 * contract. The per-domain helpers hold the rules of one domain each; all of
 * them reach the database and the caller's authority only through this class.
 *
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS, so scope is never left to the
 * database policy. Out-of-scope records answer exactly like missing ones.
 */

export type Tx = Prisma.TransactionClient;
export type Json = Prisma.InputJsonValue;

export interface Subject {
  id: string;
  organization_id: string;
  user_id: string;
  profile_id?: string | null;
}

/**
 * Self by either identity column, as the leave helpers already read it
 * (staff.user_id, or the legacy staff.profile_id): one rule for every path.
 */
export const isSelf = (subject: Subject, userId: string): boolean =>
  subject.user_id === userId || subject.profile_id === userId;

/** The request body without its intent: what a replay digest is computed over. */
export const withoutIntent = (dto: object): Record<string, unknown> => {
  const { intent_id: _intent, ...rest } = dto as Record<string, unknown>;
  void _intent;
  return rest;
};

/** A schedule row as the pure policy sees it. */
export function scheduleView(row: work_schedule_versions): ScheduleVersionView {
  return {
    id: row.id,
    version: row.version,
    effective_from: fromDbDate(row.effective_from) as string,
    effective_to: fromDbDate(row.effective_to),
    status: row.status as 'DRAFT' | 'PUBLISHED',
    shifts: readShifts(row.shifts),
  };
}

export class WlKernel {
  private readonly logger = new Logger('WorkAndLeaveHelper');

  constructor(
    readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
  ) {}

  /**
   * Fail-closed admission: the whole family is absent (404, byte-identical)
   * unless the server-evaluated flag is on for the tenant. A flag store that
   * cannot answer is "authority unavailable", never an implicit yes.
   */
  async admit(actor: WlActor): Promise<void> {
    await assertHrAdmitted(this.flags, actor.tenantId);
  }

  notFound(): WorkLeaveException {
    return new WorkLeaveException(
      WL_CODES.NOT_FOUND,
      404,
      'The requested record was not found.',
    );
  }

  async subjectOf(actor: WlActor, staffId: string): Promise<Subject> {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: actor.tenantId, deleted_at: null },
      select: {
        id: true,
        organization_id: true,
        user_id: true,
        profile_id: true,
      },
    });
    if (!staff) throw this.notFound();
    return staff;
  }

  /**
   * The leaves where the caller holds one of the allowed roles. A role row with
   * a NULL organization_id grants no leaf (ADR-006 section 5): never a wildcard.
   */
  leavesOf(
    actor: WlActor,
    allowed: readonly AppRole[],
  ): Promise<ReadonlySet<string>> {
    return managedLeaves(this.prisma, actor.tenantId, actor.userId, allowed);
  }

  /** A manager of another leaf is told the record does not exist. */
  async assertManages(
    actor: WlActor,
    organizationId: string,
    allowed: readonly AppRole[],
  ): Promise<void> {
    if (!(await this.leavesOf(actor, allowed)).has(organizationId)) {
      throw this.notFound();
    }
  }

  /** The subject themself, or a manager of their leaf; anyone else sees 404. */
  async assertSelfOrManages(
    actor: WlActor,
    subject: Subject,
    allowed: readonly AppRole[],
  ): Promise<'SELF' | 'MANAGER'> {
    if (isSelf(subject, actor.userId)) return 'SELF';
    await this.assertManages(actor, subject.organization_id, allowed);
    return 'MANAGER';
  }

  signal(signal: WlSignal, details: Record<string, unknown>): void {
    this.logger.warn(JSON.stringify({ signal, ...details }));
  }

  async run<T>(fn: () => Promise<T>, refusals: Refusals = {}): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      throw this.translate(error, refusals);
    }
  }

  translate(error: unknown, refusals: Refusals): unknown {
    return translateWorkLeaveError(error, refusals, (signal, details) =>
      this.signal(signal, details),
    );
  }

  /** Replay by intent on any lost race (see replayOnRace). */
  withReplay<T>(
    attempt: () => Promise<T>,
    lookup: () => Promise<T | null>,
  ): Promise<T> {
    return replayOnRace(attempt, lookup);
  }

  /** The audit fact is written in the same transaction as the effect. */
  audit(
    tx: Tx,
    actor: WlActor,
    action: string,
    resourceType: string,
    resourceId: string,
    changes: Record<string, unknown>,
  ) {
    return tx.audit_logs.create({
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        changes: changes as Json,
        status: 'success',
      },
    });
  }

  async exactlyOne(
    pending: Promise<{ count: number }>,
    code: string,
    message: string,
  ): Promise<void> {
    if ((await pending).count !== 1)
      throw new WorkLeaveException(code, 409, message);
  }
}
