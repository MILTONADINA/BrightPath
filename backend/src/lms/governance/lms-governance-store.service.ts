import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type {
  GovernanceActor,
  GovernanceCommand,
} from './lms-governance.contract';
import {
  entriesOf,
  storeEntries,
  withValues,
  withValuesOrNull,
} from './lms-governance-entries.helper';
import {
  sameIntent,
  type GovernanceAppend,
  type GovernanceStore,
} from './lms-governance-store.port';
import { unavailable } from './lms-governance-validation.helper';

/** Follows lms-content-policy.service.ts:99-139: CAS, replay, atomic audit. */
@Injectable()
export class LmsGovernanceStore implements GovernanceStore {
  constructor(private readonly prisma: PrismaService) {}

  async current(actor: GovernanceActor, family: string) {
    return withValuesOrNull(
      this.prisma,
      await this.prisma.lms_governance_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          family,
        },
        orderBy: { version_no: 'desc' },
      }),
    );
  }

  async findIntent(actor: GovernanceActor, intentId: string) {
    return withValuesOrNull(
      this.prisma,
      await this.prisma.lms_governance_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          intent_id: intentId,
        },
      }),
    );
  }

  async append(
    actor: GovernanceActor,
    command: GovernanceCommand,
    data: GovernanceAppend,
    revalidate: (transaction: Prisma.TransactionClient) => Promise<void>,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // School grant lock first, audit lock later: the issuer's own order.
        await revalidate(tx);
        const prior = await tx.lms_governance_versions.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: actor.schoolId,
            family: command.family,
          },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        if ((prior?.version_no ?? 0) !== command.baseVersion)
          unavailable('GOVERNANCE_BASE_VERSION_STALE');
        const { values, ...columns } = data;
        const entries = entriesOf(values);
        const row = await tx.lms_governance_versions.create({
          data: { ...columns, entry_count: entries.length },
        });
        await storeEntries(tx, row, entries);
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: actor.tenantId,
            school_id: actor.schoolId,
            user_id: actor.personId,
            action: row.operation_id,
            resource_type: 'LmsGovernanceVersion',
            resource_id: row.id,
            status: 'success',
            changes: {
              family: row.family,
              version_no: row.version_no,
              state: row.state,
            },
          },
        });
        return (await withValues(tx, [row]))[0];
      });
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      const replay = await this.findIntent(actor, command.intentId);
      if (replay && sameIntent(replay, actor, command)) return replay;
      unavailable(
        replay ? 'GOVERNANCE_INTENT_CONFLICT' : 'GOVERNANCE_BASE_VERSION_STALE',
      );
    }
  }
}
