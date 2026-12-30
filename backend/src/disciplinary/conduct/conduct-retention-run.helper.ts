import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ExecuteRetentionPlanDto } from '../dto/conduct-retention.dto';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';
import { CopyOutcome } from './conduct-retention.policy';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

export const RETENTION_RUN_REUSED_MESSAGE =
  'intent_id was already used for another request';

export function retentionOutcomeJson(outcome: CopyOutcome) {
  return {
    copy: outcome.copy,
    item_id: outcome.itemId,
    state: outcome.state,
    ordinary_read_allowed: outcome.ordinaryReadAllowed,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** The reviewer must differ from the operator and be an active user of the school. */
export async function assertRetentionReviewer(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  actorId: string,
  reviewerId: string,
): Promise<void> {
  runConductGate(() => {
    if (reviewerId === actorId) {
      throw new ConductGateError(
        'SEPARATION_VIOLATION',
        'The reviewer of a retention plan must differ from its operator',
      );
    }
  });
  const reviewer = await prisma.profiles.findFirst({
    where: {
      id: reviewerId,
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'active',
    },
    select: { id: true },
  });
  runConductGate(() => {
    if (!reviewer) {
      throw new ConductGateError(
        'POLICY_MISSING',
        'The reviewer must be a current, active user of this school',
      );
    }
  });
}

/** Items must all be evidence of this tenant and school; returns the held ids. */
export async function loadHeldRetentionItems(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  dto: ExecuteRetentionPlanDto,
): Promise<ReadonlySet<string>> {
  const ids = [...new Set(dto.steps.map((s) => s.item_id))];
  const items = await prisma.conduct_evidence_items.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
    take: 100,
  });
  if (items.length !== ids.length) {
    throw new NotFoundException('Evidence not found');
  }
  const holds = await prisma.conduct_legal_holds.findMany({
    where: {
      item_id: { in: ids },
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { item_id: true },
    distinct: ['item_id'],
    take: 100,
  });
  return new Set(holds.map((h) => h.item_id));
}

/** One append-only run record plus its audit row, in one transaction. */
export async function persistRetentionRun(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  organizationId: string,
  dto: ExecuteRetentionPlanDto,
  digest: string,
  outcomes: ReturnType<typeof retentionOutcomeJson>[],
  partial: boolean,
) {
  try {
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.conduct_retention_runs.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: dto.intent_id,
          request_digest: digest,
          legal_basis_ref: dto.legal_basis_ref,
          reviewed_by: dto.reviewed_by,
          executed_by: actorId,
          outcomes,
          partial,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          action: 'conduct.retention.executed',
          resource_type: 'conduct_retention_run',
          resource_id: created.id,
          school_id: organizationId,
          status: 'success',
        },
      });
      return created;
    });
    return { id: row.id, partial, outcomes, replayed: false };
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ConflictException(RETENTION_RUN_REUSED_MESSAGE);
    throw error;
  }
}
