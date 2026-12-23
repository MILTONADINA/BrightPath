import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LocalePolicyIntentDto } from './dto/locale-policy-common.dto';
import type {
  LocalePolicyDraftLegalHoldDto,
  LocalePolicyLegalHoldPageQueryDto,
  LocalePolicyLiftLegalHoldDto,
} from './dto/locale-policy-legal-hold.dto';
import {
  NAMED_APPROVER,
  type NamedApproverPort,
} from './locale-policy-authority.ports';
import {
  localePolicyDigest,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import {
  holdDraftView,
  holdView,
  insertHoldDraft,
  liftHold,
  publishHoldDraft,
  type HoldScope,
} from './locale-policy-legal-hold.helper';
import type { LocalePolicyActor } from './locale-policy-level-structure.service';
import {
  keysetArgs,
  mapLifecycleRace,
  recordPage,
} from './locale-policy-lifecycle.helper';
import type { LocalePolicyOperationId } from './locale-policy-operations.catalogue';
import { assertSchoolInScope } from './locale-policy-request';

/**
 * J128: the lifecycle of privacy_legal_holds (school data). Staff draft, a
 * person the school named publishes, a different person than the placer lifts.
 */
@Injectable()
export class LocalePolicyLegalHoldService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
  ) {}

  draft(actor: LocalePolicyActor, dto: LocalePolicyDraftLegalHoldDto) {
    return this.write(
      actor,
      dto.organization_id,
      { operation: 'PRIVACY_HOLD_DRAFT', targetId: null, body: dto },
      (tx, scope) => insertHoldDraft(tx, scope, dto),
    );
  }

  publish(
    actor: LocalePolicyActor,
    draftId: string,
    organizationId: string,
    dto: LocalePolicyIntentDto,
  ) {
    return this.write(
      actor,
      organizationId,
      { operation: 'PRIVACY_HOLD_PUBLISH', targetId: draftId, body: dto },
      (tx, scope) => publishHoldDraft(tx, scope, this.approvers, draftId),
    );
  }

  lift(
    actor: LocalePolicyActor,
    holdId: string,
    organizationId: string,
    dto: LocalePolicyLiftLegalHoldDto,
  ) {
    return this.write(
      actor,
      organizationId,
      { operation: 'PRIVACY_HOLD_LIFT', targetId: holdId, body: dto },
      (tx, scope) => liftHold(tx, scope, this.approvers, holdId, dto),
    );
  }

  async list(
    actor: LocalePolicyActor,
    query: LocalePolicyLegalHoldPageQueryDto,
  ) {
    const { take, ...page } = keysetArgs(
      this.scoped(actor, query.organization_id),
      query,
    );
    const rows = await this.prisma.privacy_legal_holds.findMany({
      ...page,
      take,
    });
    return recordPage(rows, query.limit, holdView);
  }

  async listDrafts(
    actor: LocalePolicyActor,
    query: LocalePolicyLegalHoldPageQueryDto,
  ) {
    const { take, ...page } = keysetArgs(
      this.scoped(actor, query.organization_id),
      query,
    );
    const rows = await this.prisma.privacy_legal_hold_drafts.findMany({
      ...page,
      take,
    });
    return recordPage(rows, query.limit, holdDraftView);
  }

  private scoped(actor: LocalePolicyActor, organizationId: string) {
    assertSchoolInScope(actor.scope, organizationId);
    return { tenant_id: actor.tenantId, organization_id: organizationId };
  }

  private async write<T extends object>(
    actor: LocalePolicyActor,
    organizationId: string,
    intent: {
      operation: LocalePolicyOperationId;
      targetId: string | null;
      body: { intent_id: string };
    },
    effect: (
      tx: Parameters<typeof insertHoldDraft>[0],
      scope: HoldScope,
    ) => Promise<T>,
  ): Promise<T> {
    assertSchoolInScope(actor.scope, organizationId);
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest(intent.operation, intent.targetId, {
      ...intent.body,
    });
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: intent.operation,
              intentId: intent.body.intent_id,
              digest,
            },
            () => effect(tx, scope),
          ),
        ),
      'LOCALE.HOLD.NOT_ACTIVE',
    );
  }
}
