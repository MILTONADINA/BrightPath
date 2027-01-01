import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';

type RuleActor = ReturnType<typeof schoolGrantActor>;

/** Structural row shape so the helper stays independent of the Prisma client. */
export type RuleRow = {
  id: string;
  version: number;
  state: string;
  period_days: number;
  lawful_basis: string;
  basis_reason: string;
  drafted_by: string | null;
  approved_by: string | null;
  approved_at: Date | null;
  valid_from: Date | null;
  valid_to: Date | null;
  terminated_by: string | null;
  terminate_reason: string | null;
};

/**
 * The school the session acts in, and only when the capability is held there.
 * A session with no single acting school is refused; no other granted school
 * is picked for it.
 */
export function ruleSchool(
  actor: RuleActor,
  actingSchoolId: string | null | undefined,
): string {
  if (
    !actingSchoolId ||
    actor.scope.tenantWide ||
    !actor.scope.organizationIds.includes(actingSchoolId)
  ) {
    throw new ForbiddenException(
      'The capability for this operation is not granted at the acting school.',
    );
  }
  return actingSchoolId;
}

/**
 * Takes the lock every grant writer takes, then reads the time and every named
 * capability again. A grant that ended while the request waited refuses here,
 * before the first write, so the same key works once the grant is back. One
 * lock per school also orders drafts, publications, endings and keeps.
 */
export function lockStillHolding(
  tx: Prisma.TransactionClient,
  actor: RuleActor,
  schoolId: string,
  capabilities: readonly string[],
): Promise<Date> {
  return beforeWrite(async () => {
    await lockSchoolGrants(tx, actor.tenantId, schoolId);
    const now = await databaseNow(tx);
    for (const capability of capabilities) {
      const held =
        now !== null &&
        (await holdsCapability(
          actor.tenantId,
          schoolId,
          capability,
          actor.userId,
          now,
          tx,
        ));
      if (!held) {
        throw new ForbiddenException(
          'The capability for this operation is not granted.',
        );
      }
    }
    if (!now)
      throw new ForbiddenException('The current time is not available.');
    return now;
  });
}

export function ruleView(row: RuleRow) {
  return {
    id: row.id,
    version: row.version,
    state: row.state,
    period_days: row.period_days,
    lawful_basis: row.lawful_basis,
    basis_reason: row.basis_reason,
    drafted_by: row.drafted_by,
    approved_by: row.approved_by,
    approved_at: row.approved_at,
    valid_from: row.valid_from,
    valid_to: row.valid_to,
    terminated_by: row.terminated_by,
    terminate_reason: row.terminate_reason,
  };
}

export async function retentionState(
  db: Pick<Prisma.TransactionClient, 'sync_retention_rules'>,
  actor: RuleActor,
  schoolId: string,
) {
  const at = { tenant_id: actor.tenantId, organization_id: schoolId };
  const [versions, live] = await Promise.all([
    db.sync_retention_rules.findMany({
      where: at,
      orderBy: { version: 'desc' },
      take: 100,
    }),
    db.sync_retention_rules.findFirst({
      where: { ...at, state: 'live' },
    }),
  ]);
  return {
    live: live ? ruleView(live) : null,
    versions: versions.map(ruleView),
  };
}

export function writeRuleAudit(
  tx: Prisma.TransactionClient,
  actor: RuleActor,
  row: RuleRow,
  action: 'CREATE' | 'UPDATE',
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action,
      resource_type: 'sync.retention_rule',
      resource_id: row.id,
      changes: { state: row.state, version: row.version },
      status: 'success',
    },
  });
}
