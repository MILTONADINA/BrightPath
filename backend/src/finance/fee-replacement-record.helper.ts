import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { writeFinanceCollectionAudit } from '../finance-collection/fee-policy/finance-collection-audit.helper';
import type { RecordFeeReplacementDto } from './dto/fee-replacement.dto';
import { withFeeCatalogLock } from './fee-catalog-lock.helper';
import {
  recordReplacement,
  replacementLineage,
} from './fee-structure-lineage.helper';

type Tx = Prisma.TransactionClient;

interface Actor {
  tenantId: string;
  /** The schools where the actor holds the draft grant. */
  schools: string[];
  actorId: string;
}

const recordedOnce = () =>
  new ConflictException(
    'What this fee replaces is recorded once and cannot go in a circle',
  );

const stamp = (dto: RecordFeeReplacementDto, actor: Actor) => ({
  lineage_reason: dto.reason,
  lineage_recorded_by: actor.actorId,
  lineage_recorded_at: new Date(),
});

/** A structure of one of the actor's schools; a tenant-wide one is not. */
async function structure(tx: Tx, actor: Actor, dto: RecordFeeReplacementDto) {
  const current = await tx.fee_structures.findFirst({
    where: {
      id: dto.fee_id,
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
      deleted_at: null,
    },
  });
  if (!current) throw new NotFoundException('Fee structure not found');
  const lineage = await recordReplacement(tx, actor.tenantId, current, dto);
  const written = current.lineage_id !== lineage;
  if (written) {
    await tx.fee_structures.update({
      where: { id: current.id, tenant_id: actor.tenantId },
      data: { lineage_id: lineage, ...stamp(dto, actor) },
    });
  }
  return { lineage, written, organizationId: current.organization_id };
}

/** Two fees one published version holds are two fees, not a replacement. */
async function assertItemNeverPublishedWith(
  tx: Tx,
  tenantId: string,
  itemKey: string,
  dto: RecordFeeReplacementDto,
) {
  const idsOf = async (key: string) =>
    (
      await tx.finance_fee_items.findMany({
        where: { item_key: key, tenant_id: tenantId },
        select: { id: true },
        take: 1_000,
      })
    ).map((row) => row.id);
  const replaced = dto.replaces_fee_item_id
    ? await tx.finance_fee_items.findFirst({
        where: { id: dto.replaces_fee_item_id, tenant_id: tenantId },
        select: { item_key: true },
      })
    : null;
  const together = await tx.fee_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      status: { not: 'draft' },
      AND: [
        { fee_item_ids: { hasSome: await idsOf(itemKey) } },
        replaced
          ? { fee_item_ids: { hasSome: await idsOf(replaced.item_key) } }
          : { fee_structure_ids: { has: dto.replaces_fee_structure_id! } },
      ],
    },
    select: { id: true },
  });
  if (together) {
    throw new ConflictException(
      'A published fee version holds both fees, so one cannot replace the other',
    );
  }
}

/** The current version of an item; earlier versions share its lineage. */
async function item(tx: Tx, actor: Actor, dto: RecordFeeReplacementDto) {
  const current = await tx.finance_fee_items.findFirst({
    where: {
      id: dto.fee_id,
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
      status: 'current',
    },
  });
  if (!current) throw new NotFoundException('Fee item not found');
  const lineage = await replacementLineage(
    tx,
    actor.tenantId,
    {
      organizationId: current.organization_id,
      academicYearId: current.academic_year_id,
    },
    dto,
  );
  const recorded = await tx.finance_fee_items.findFirst({
    where: {
      tenant_id: actor.tenantId,
      item_key: current.item_key,
      lineage_id: { not: null },
    },
    select: { lineage_id: true },
  });
  const organizationId = current.organization_id;
  if (recorded?.lineage_id === lineage) {
    return { lineage, written: false, organizationId };
  }
  if (recorded || lineage === current.item_key) throw recordedOnce();
  await assertItemNeverPublishedWith(tx, actor.tenantId, current.item_key, dto);
  await tx.finance_fee_items.update({
    where: { id: current.id, tenant_id: actor.tenantId },
    data: { lineage_id: lineage, ...stamp(dto, actor) },
  });
  return { lineage, written: true, organizationId };
}

/**
 * features/feature-19 FR-019.b: a drafter records what a fee of their school
 * replaces. The same record again writes nothing.
 */
export function recordFeeReplacement(
  prisma: PrismaService,
  actor: Actor,
  dto: RecordFeeReplacementDto,
) {
  if (!dto.replaces_fee_structure_id === !dto.replaces_fee_item_id) {
    throw new BadRequestException('Name one replaced fee');
  }
  return withFeeCatalogLock(prisma, actor.tenantId, async (tx) => {
    const record = dto.fee_kind === 'item' ? item : structure;
    const { lineage, written } = await record(tx, actor, dto);
    if (written) {
      await writeFinanceCollectionAudit(tx, {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        resourceType:
          dto.fee_kind === 'item' ? 'FinanceFeeItem' : 'FeeStructure',
        resourceId: dto.fee_id,
        action: 'finance.fee.replacement_recorded',
      });
    }
    return { fee_kind: dto.fee_kind, fee_id: dto.fee_id, lineage_id: lineage };
  });
}
