import {
  ConflictException,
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
  EMERGENCY_DISPATCH_PORT,
  EMERGENCY_WINDOW_PORT,
  UnconfiguredEmergencyDispatch,
  type EmergencyDispatchPort,
  type EmergencyDispatchState,
  type EmergencyWindowPort,
} from './clinical-emergency.ports';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';
import {
  decideEmergencyWindow,
  decideIntentReplay,
  refusalException,
} from '../common/graph-clinical-policy-helper';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';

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
    @Inject(EMERGENCY_DISPATCH_PORT)
    private readonly dispatch: EmergencyDispatchPort = new UnconfiguredEmergencyDispatch(),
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
    const decidedWindow = decideEmergencyWindow(
      await this.windows.currentWindow({
        tenantId,
        organizationId: learner.organization_id,
        actorId,
      }),
    );
    if (!decidedWindow.ok) throw refusalException(decidedWindow.refusal);
    const window = decidedWindow.window;
    const prior = await this.prisma.clinical_emergency_actions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    const digest = emergencyActionDigest(
      {
        tenantId,
        organizationId: learner.organization_id,
        actorId,
        intentId: dto.intent_id,
      },
      learner.id,
      dto,
    );
    const replay = decideIntentReplay(prior?.effect_digest, digest);
    if (replay === 'conflict') {
      // FR-011: a replay matches only the same operation, actor, school and content.
      throw new ConflictException(
        'This intent id was used for a different emergency action',
      );
    }
    if (prior && replay === 'replay') {
      // A replay returns the stored dispatch state and never dispatches again.
      return {
        id: prior.id,
        review_state: prior.review_state,
        dispatch_state: prior.dispatch_state,
        replayed: true,
      };
    }
    // Persist first (pending) so a lost dispatch response is never unrecorded.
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
        effect_digest: digest,
        dispatch_state: 'pending',
      },
    });
    const dispatchState = await this.dispatchOnce({
      tenantId,
      organizationId: learner.organization_id,
      intentId: dto.intent_id,
    });
    await this.recordDispatch(
      tenantId,
      learner.organization_id,
      row.id,
      dispatchState,
    );
    return {
      id: row.id,
      review_state: row.review_state,
      dispatch_state: dispatchState,
      replayed: false,
    };
  }

  /** A port error or missing outcome is indeterminate, never sent (FR-011). */
  private async dispatchOnce(input: {
    tenantId: string;
    organizationId: string;
    intentId: string;
  }): Promise<EmergencyDispatchState> {
    try {
      return await this.dispatch.dispatch(input);
    } catch {
      return 'indeterminate';
    }
  }

  private async recordDispatch(
    tenantId: string,
    organizationId: string,
    id: string,
    state: EmergencyDispatchState,
  ): Promise<void> {
    const recorded = await this.prisma.clinical_emergency_actions.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: organizationId,
        dispatch_state: 'pending',
      },
      data: { dispatch_state: state },
    });
    if (recorded.count !== 1) {
      throw new ConflictException(
        'Emergency action changed concurrently; reload the current record',
      );
    }
  }
}

/** FR-011 effect digest for one emergency action (operation, actor, school, intent, content). */
export function emergencyActionDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  dto: Pick<RecordEmergencyActionDto, 'reason' | 'disclosure_scope'>,
): string {
  return effectDigest('clinical-emergency-action.record', binding, {
    learner_id: learnerId,
    reason: dto.reason,
    disclosure_scope: dto.disclosure_scope,
  });
}
