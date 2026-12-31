import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { writeFinanceCollectionAudit } from '../finance-collection/fee-policy/finance-collection-audit.helper';
import type { RecordFeeAdditionDto } from './dto/fee-addition.dto';
import type { FeeKind } from './dto/fee-replacement.dto';
import { withFeeCatalogLock } from './fee-catalog-lock.helper';
import { feePrewrite, requireFeeWriteGrant } from './fee-write-grant.helper';
import { lockFinanceTenantWriter } from './finance-exact-relation-guard.helper';
import { loadFeeComponents } from './fee-component.helper';
import { financeForbidden } from './finance-refusal';
import {
  applicableLines,
  loadPublishedVersion,
} from '../finance-collection/obligations/finance-obligation-capture.helper';
import { splitAlreadyBilled } from '../finance-collection/obligations/finance-obligation-billed.helper';

type Tx = Prisma.TransactionClient;

/** `schools` are those where the actor holds the route's grant. */
export interface AdditionActor {
  tenantId: string;
  schools: string[];
  actorId: string;
}

interface Place {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
}

/**
 * The key of a fee that is real in this school and year: a structure's id (its
 * school's or tenant-wide) or an item's key. A new fee must still be there; a
 * billed old fee may since have been removed.
 */
async function feeKey(
  tx: Tx,
  at: Place,
  kind: FeeKind,
  id: string,
  live: boolean,
): Promise<string> {
  const year = {
    id,
    tenant_id: at.tenantId,
    academic_year_id: at.academicYearId,
  };
  if (kind === 'item') {
    const item = await tx.finance_fee_items.findFirst({
      where: { ...year, organization_id: at.organizationId },
      select: { item_key: true },
    });
    if (item) return item.item_key;
  } else {
    const structure = await tx.fee_structures.findFirst({
      where: {
        ...year,
        OR: [{ organization_id: at.organizationId }, { organization_id: null }],
        ...(live ? { deleted_at: null } : {}),
      },
      select: { id: true },
    });
    if (structure) return structure.id;
  }
  throw new NotFoundException('Fee not found in this school and year');
}

const audit = (tx: Tx, actor: AdditionActor, id: string, done: string) =>
  writeFinanceCollectionAudit(tx, {
    tenantId: actor.tenantId,
    actorId: actor.actorId,
    resourceType: 'FinanceFeeAddition',
    resourceId: id,
    action: `finance.fee.addition_${done}`,
  });

/** The drafter's half: it changes nothing until a second person approves. */
export function recordFeeAddition(
  prisma: PrismaService,
  actor: AdditionActor,
  dto: RecordFeeAdditionDto,
) {
  const recorded = withFeeCatalogLock(prisma, actor.tenantId, (tx) =>
    feePrewrite(async (writing) => {
      // The school is that of the refused row, among those the caller holds.
      const refused = await tx.finance_obligation_batch_items.findFirst({
        where: {
          id: dto.batch_item_id,
          outcome: 'refused',
          refusal_reason: 'unrecorded_fee_replacement',
          tenant_id: actor.tenantId,
          organization_id: { in: actor.schools },
        },
        select: {
          organization_id: true,
          batch_id: true,
          student_id: true,
          source_fee_item_ids: true,
        },
      });
      if (!refused) throw new NotFoundException('Refused batch item not found');
      await lockFinanceTenantWriter(tx, actor.tenantId);
      await requireFeeWriteGrant(
        tx,
        actor.tenantId,
        refused.organization_id,
        actor.actorId,
        'finance.fee.draft',
      );
      const at = {
        tenantId: actor.tenantId,
        organizationId: refused.organization_id,
        academicYearId: dto.academic_year_id,
      };
      const batch = await tx.finance_obligation_batches.findFirst({
        where: {
          id: refused.batch_id,
          tenant_id: actor.tenantId,
          organization_id: at.organizationId,
          academic_year_id: at.academicYearId,
        },
        select: { fee_policy_version_id: true, term_id: true },
      });
      if (!batch)
        throw new NotFoundException('Refused batch not found in this year');
      const added = await feeKey(
        tx,
        at,
        dto.new_fee_kind,
        dto.new_fee_id,
        true,
      );
      const billed = await feeKey(
        tx,
        at,
        dto.old_fee_kind,
        dto.old_fee_id,
        false,
      );
      const { find } = await loadFeeComponents(tx, at, {
        keys: [added, billed],
      });
      if (find(added) === find(billed)) {
        throw new ConflictException(
          'These two fees count as one fee, so one cannot be charged in addition to the other',
        );
      }
      const pair = {
        tenant_id: actor.tenantId,
        organization_id: at.organizationId,
        academic_year_id: at.academicYearId,
        new_fee_key: added,
        old_fee_key: billed,
      };
      const live = await tx.finance_fee_additions.findFirst({
        where: { ...pair, withdrawn_at: null },
      });
      if (live) {
        return {
          id: live.id,
          status: live.approved_at ? 'approved' : 'waiting',
        };
      }
      // Reuse issuance's identity decision, not display names from the refusal.
      const version = await loadPublishedVersion(
        tx,
        actor.tenantId,
        {
          tenantWide: false,
          organizationIds: [at.organizationId],
        },
        batch.fee_policy_version_id,
      );
      let matches = false;
      await splitAlreadyBilled(
        tx,
        {
          ...at,
          policyId: version.policyId,
          studentId: refused.student_id,
          termId: batch.term_id,
        },
        applicableLines(version.lines, refused.source_fee_item_ids),
        (line, structure, item) => {
          const next =
            dto.new_fee_kind === 'item'
              ? line.fee_item_id
              : line.fee_structure_id;
          const old = dto.old_fee_kind === 'item' ? item : structure;
          if (next === dto.new_fee_id && old === dto.old_fee_id) matches = true;
        },
      );
      if (!matches)
        throw new ConflictException(
          'These fees do not match the learner’s current refusal',
        );
      writing();
      const row = await tx.finance_fee_additions.create({
        data: {
          ...pair,
          new_fee_kind: dto.new_fee_kind,
          old_fee_kind: dto.old_fee_kind,
          reason: dto.reason,
          drafted_by: actor.actorId,
        },
      });
      await audit(tx, actor, row.id, 'recorded');
      return { id: row.id, status: 'waiting' };
    }),
  );
  // Two records of one pair at once: the live-pair index refuses the second.
  return recorded.catch((error: unknown) => {
    if ((error as { code?: unknown }).code !== 'P2002') throw error;
    throw new ConflictException(
      'This pair is being recorded at the same moment: try again',
    );
  });
}

async function liveRow(tx: Tx, actor: AdditionActor, id: string) {
  const row = await tx.finance_fee_additions.findFirst({
    where: {
      id,
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
    },
  });
  if (!row) throw new NotFoundException('Additional fee record not found');
  return row;
}

/**
 * Approval and withdrawal take the lock issuing takes
 * (finance-obligation-issue.helper decideBatchItem), before reading anything.
 * The order is catalogue, then finance; issuing takes the finance lock alone,
 * so there is no cycle. Read committed on purpose: a serializable snapshot is
 * taken when the first lock is asked for, before a bill being issued commits.
 */
function besideIssuing<T>(
  prisma: PrismaService,
  tenantId: string,
  work: (tx: Tx) => Promise<T>,
): Promise<T> {
  return withFeeCatalogLock(prisma, tenantId, async (tx) => {
    await lockFinanceTenantWriter(tx, tenantId);
    return work(tx);
  });
}

export function approveFeeAddition(
  prisma: PrismaService,
  actor: AdditionActor,
  id: string,
) {
  return besideIssuing(prisma, actor.tenantId, (tx) =>
    feePrewrite(async (writing) => {
      const row = await liveRow(tx, actor, id);
      await requireFeeWriteGrant(
        tx,
        actor.tenantId,
        row.organization_id,
        actor.actorId,
        'finance.fee.publish',
      );
      if (row.withdrawn_at) {
        throw new ConflictException('This record was withdrawn');
      }
      if (row.drafted_by === actor.actorId) {
        throw financeForbidden('A second person approves an additional fee');
      }
      if (!row.approved_at) {
        writing();
        await tx.finance_fee_additions.updateMany({
          where: {
            id,
            tenant_id: actor.tenantId,
            organization_id: row.organization_id,
            approved_at: null,
            withdrawn_at: null,
          },
          data: { approved_by: actor.actorId, approved_at: new Date() },
        });
        await audit(tx, actor, id, 'approved');
      }
      return { id, status: 'approved' };
    }),
  );
}

/** Every version row of an item's key; a structure key has none. */
async function itemVersions(tx: Tx, tenantId: string, key: string) {
  const rows = await tx.finance_fee_items.findMany({
    where: { tenant_id: tenantId, item_key: key },
    select: { id: true },
    take: 101,
  });
  if (rows.length > 100) {
    throw new ConflictException(
      'This fee has too many versions to check its bills, so the record cannot be withdrawn',
    );
  }
  return rows.map((row) => row.id);
}

/** An invoice line of exactly this fee. */
const lineOf = async (tx: Tx, tenantId: string, key: string) => ({
  OR: [
    { fee_structure_id: key },
    {
      source_fee_item_id: { in: await itemVersions(tx, tenantId, key) },
    },
  ],
});

/**
 * Refused once a learner billed the old fee was also billed the new one. No
 * time is compared: an invoice may carry a time older than the approval.
 */
export function withdrawFeeAddition(
  prisma: PrismaService,
  actor: AdditionActor,
  id: string,
) {
  return besideIssuing(prisma, actor.tenantId, (tx) =>
    feePrewrite(async (writing) => {
      const row = await liveRow(tx, actor, id);
      await requireFeeWriteGrant(
        tx,
        actor.tenantId,
        row.organization_id,
        actor.actorId,
        'finance.fee.draft',
      );
      if (row.withdrawn_at) return { id, status: 'withdrawn' };
      if (row.approved_at) {
        const year = {
          tenant_id: actor.tenantId,
          organization_id: row.organization_id,
          academic_year_id: row.academic_year_id,
        };
        const added = await lineOf(tx, actor.tenantId, row.new_fee_key);
        const beside = await lineOf(tx, actor.tenantId, row.old_fee_key);
        const issued = await tx.invoice_items.findFirst({
          where: {
            tenant_id: actor.tenantId,
            ...added,
            invoices: {
              is: {
                ...year,
                students: {
                  is: {
                    invoices: {
                      some: { ...year, invoiceItems: { some: beside } },
                    },
                  },
                },
              },
            },
          },
          select: { id: true },
        });
        if (issued) {
          throw new ConflictException(
            'A bill was already issued for this additional fee, so it cannot be withdrawn',
          );
        }
      }
      writing();
      await tx.finance_fee_additions.updateMany({
        where: {
          id,
          tenant_id: actor.tenantId,
          organization_id: row.organization_id,
          withdrawn_at: null,
        },
        data: { withdrawn_by: actor.actorId, withdrawn_at: new Date() },
      });
      await audit(tx, actor, id, 'withdrawn');
      return { id, status: 'withdrawn' };
    }),
  );
}
