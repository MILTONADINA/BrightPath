import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LocalePolicyIntentDto } from './dto/locale-policy-common.dto';
import type {
  LocalePolicyDraftLegalHoldDto,
  LocalePolicyLegalHoldPageQueryDto,
  LocalePolicyLiftLegalHoldDto,
} from './dto/locale-policy-legal-hold.dto';
import type { LocalePolicyHoldPeopleQueryDto } from './dto/locale-policy-legal-hold-people.dto';
import {
  holdPeople,
  withSubjectNames,
} from './locale-policy-legal-hold-people.helper';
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
  requireNamedApprover,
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
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

type HoldActor = LocalePolicyActor & { sessionId: string | null };

/**
 * J128: the lifecycle of privacy_legal_holds (school data). A person the school
 * named places a hold with a reason, another named person publishes it, and a
 * named person who did not place it lifts it.
 */
@Injectable()
export class LocalePolicyLegalHoldService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
    private readonly fence: LocalePolicyWriteFence,
  ) {}

  draft(actor: HoldActor, dto: LocalePolicyDraftLegalHoldDto) {
    return this.write(
      actor,
      dto.organization_id,
      { operation: 'PRIVACY_HOLD_DRAFT', targetId: null, body: dto },
      (tx, scope) => insertHoldDraft(tx, scope, dto),
    );
  }

  publish(
    actor: HoldActor,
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
    actor: HoldActor,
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
    return withSubjectNames(
      this.prisma,
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      recordPage(rows, query.limit, holdView),
    );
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
    return withSubjectNames(
      this.prisma,
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      recordPage(rows, query.limit, holdDraftView),
    );
  }

  people(actor: LocalePolicyActor, query: LocalePolicyHoldPeopleQueryDto) {
    assertSchoolInScope(actor.scope, query.organization_id);
    return holdPeople(
      this.prisma,
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      query,
    );
  }

  private scoped(actor: LocalePolicyActor, organizationId: string) {
    assertSchoolInScope(actor.scope, organizationId);
    return { tenant_id: actor.tenantId, organization_id: organizationId };
  }

  /**
   * LC-009, in the writing transaction: the lock of the school's holds, then
   * the second factor and the nomination read again, then the intent.
   */
  private async write<T extends object>(
    actor: HoldActor,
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
        this.prisma.$transaction(async (tx) => {
          await this.fence.hold(
            tx,
            `legal_holds:${organizationId}`,
            actor.actorId,
            actor.sessionId,
          );
          await requireNamedApprover(this.approvers, tx, scope);
          return runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: intent.operation,
              intentId: intent.body.intent_id,
              digest,
            },
            () => effect(tx, scope),
          );
        }),
      'LOCALE.HOLD.NOT_ACTIVE',
    );
  }
}
