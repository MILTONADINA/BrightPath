import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  EMERGENCY_WINDOW_PORT,
  type EmergencyWindowPort,
} from './clinical-emergency.ports';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';

/**
 * US-07.5 / FR-005: an emergency or break-glass action is recorded with its
 * actor, reason, minimum disclosure and window, and opens for review. Recording
 * never verifies safety and never authorises treatment; manual procedures are
 * never blocked by this service.
 */
@Injectable()
export class ClinicalEmergencyActionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(EMERGENCY_WINDOW_PORT)
    private readonly windows: EmergencyWindowPort,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: RecordEmergencyActionDto,
  ) {
    const learner = await this.prisma.students.findFirst({
      where: { id: dto.learner_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    // Unknown learner and learner outside the actor school answer one body.
    if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
      throw new NotFoundException('Learner not found');
    }
    const window = await this.windows.currentWindow({
      tenantId,
      organizationId: learner.organization_id,
      actorId,
    });
    if (!window) {
      throw new ForbiddenException(
        'No current emergency or break-glass window for this actor',
      );
    }
    const prior = await this.prisma.clinical_emergency_actions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      const same =
        prior.actor_id === actorId &&
        prior.learner_id === dto.learner_id &&
        prior.reason === dto.reason &&
        prior.disclosure_scope === dto.disclosure_scope;
      if (!same) {
        throw new ConflictException(
          'This intent id was used for a different emergency action',
        );
      }
      return { id: prior.id, review_state: prior.review_state, replayed: true };
    }
    const row = await this.prisma.clinical_emergency_actions.create({
      data: {
        tenant_id: tenantId,
        organization_id: learner.organization_id,
        learner_id: learner.id,
        actor_id: actorId,
        window_id: window.windowId,
        intent_id: dto.intent_id,
        reason: dto.reason,
        disclosure_scope: dto.disclosure_scope,
      },
    });
    return { id: row.id, review_state: row.review_state, replayed: false };
  }
}
