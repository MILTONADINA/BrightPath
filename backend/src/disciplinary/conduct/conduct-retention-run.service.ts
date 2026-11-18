import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CONDUCT_RETENTION_OPERATOR_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { ExecuteRetentionPlanDto } from '../dto/conduct-retention.dto';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import {
  RETENTION_RUN_REUSED_MESSAGE,
  assertRetentionReviewer,
  loadHeldRetentionItems,
  persistRetentionRun,
  retentionOutcomeJson,
} from './conduct-retention-run.helper';
import { assertCapabilityAssignment } from './conduct-safety-authority.helper';
import {
  assertNotHeld,
  executeRetentionPlan,
} from './conduct-retention.policy';

const SCHOOL_HIDDEN_MESSAGE = 'School not found';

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
    await assertRetentionReviewer(
      this.prisma,
      tenantId,
      school.id,
      actorId,
      dto.reviewed_by,
    );

    const digest = intakeRequestDigest({ ...dto, actor_id: actorId });
    const replay = await this.prisma.conduct_retention_runs.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(RETENTION_RUN_REUSED_MESSAGE);
      }
      return {
        id: replay.id,
        partial: replay.partial,
        outcomes: replay.outcomes,
        replayed: true,
      };
    }

    const held = await loadHeldRetentionItems(
      this.prisma,
      tenantId,
      school.id,
      dto,
    );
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
    ).map(retentionOutcomeJson);
    const partial = outcomes.some(
      (o) =>
        o.state === 'retained_held' || o.state === 'exception_backup_pending',
    );
    return persistRetentionRun(
      this.prisma,
      tenantId,
      actorId,
      school.id,
      dto,
      digest,
      outcomes,
      partial,
    );
  }
}
