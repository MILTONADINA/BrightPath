import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CONDUCT_RETENTION_OPERATOR_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { ExecuteRetentionPlanDto } from '../dto/conduct-retention.dto';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { ConductGateError } from './conduct-errors';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import { assertCapabilityAssignment } from './conduct-safety-authority.helper';
import {
  CopyOutcome,
  assertNotHeld,
  executeRetentionPlan,
} from './conduct-retention.policy';

const RUN_REUSED_MESSAGE = 'intent_id was already used for another request';
const SCHOOL_HIDDEN_MESSAGE = 'School not found';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

function outcomeJson(outcome: CopyOutcome) {
  return {
    copy: outcome.copy,
    item_id: outcome.itemId,
    state: outcome.state,
    ordinary_read_allowed: outcome.ordinaryReadAllowed,
  };
}

/**
 * FR-014 / US-60.8: a separately authorized operator executes one exact reviewed
 * plan for one school. The operator holds a retention-operator assignment for
 * that school (never a role label), the reviewer is a different active user, and
 * every item is an evidence item of that tenant and school. A legal hold wins:
 * the held copy is reported as retained_held and the run as partial, never
 * destroyed. The run is one append-only record with an in-transaction audit row.
 */
@Injectable()
export class ConductRetentionRunService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    tenantId: string,
    actorId: string,
    dto: ExecuteRetentionPlanDto,
  ) {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_MANAGE_ROLES,
    );
    const school = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school || !scopeCoversOrganization(scope, school.id)) {
      throw new NotFoundException(SCHOOL_HIDDEN_MESSAGE);
    }
    await assertCapabilityAssignment(
      this.prisma,
      tenantId,
      actorId,
      school.id,
      CONDUCT_RETENTION_OPERATOR_CAPABILITY,
      'Retention operator capability required',
      SCHOOL_HIDDEN_MESSAGE,
    );
    await this.assertReviewer(tenantId, school.id, actorId, dto.reviewed_by);

    const digest = intakeRequestDigest({ ...dto, actor_id: actorId });
    const replay = await this.prisma.conduct_retention_runs.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(RUN_REUSED_MESSAGE);
      }
      return {
        id: replay.id,
        partial: replay.partial,
        outcomes: replay.outcomes,
        replayed: true,
      };
    }

    const held = await this.heldItems(tenantId, school.id, dto);
    if (dto.refuse_if_held) {
      for (const step of dto.steps) {
        if (step.action === 'purge') {
          runConductGate(() => assertNotHeld(step.item_id, held));
        }
      }
    }
    const outcomes = runConductGate(() =>
      executeRetentionPlan(
        {
          id: dto.intent_id,
          approvedBy: dto.reviewed_by,
          legalBasisRef: dto.legal_basis_ref,
          steps: dto.steps.map((s) => ({
            copy: s.copy,
            action: s.action,
            itemId: s.item_id,
          })),
        },
        held,
      ),
    ).map(outcomeJson);
    const partial = outcomes.some(
      (o) =>
        o.state === 'retained_held' || o.state === 'exception_backup_pending',
    );
    return this.persist(
      tenantId,
      actorId,
      school.id,
      dto,
      digest,
      outcomes,
      partial,
    );
  }

  private async assertReviewer(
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
    const reviewer = await this.prisma.profiles.findFirst({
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
  private async heldItems(
    tenantId: string,
    organizationId: string,
    dto: ExecuteRetentionPlanDto,
  ): Promise<ReadonlySet<string>> {
    const ids = [...new Set(dto.steps.map((s) => s.item_id))];
    const items = await this.prisma.conduct_evidence_items.findMany({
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
    const holds = await this.prisma.conduct_legal_holds.findMany({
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

  private async persist(
    tenantId: string,
    actorId: string,
    organizationId: string,
    dto: ExecuteRetentionPlanDto,
    digest: string,
    outcomes: ReturnType<typeof outcomeJson>[],
    partial: boolean,
  ) {
    try {
      const row = await this.prisma.$transaction(async (tx) => {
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
        await tx.audit_logs.create({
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
        throw new ConflictException(RUN_REUSED_MESSAGE);
      throw error;
    }
  }
}
