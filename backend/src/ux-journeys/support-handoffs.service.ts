import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decideHandoffCreate,
  type HandoffRefusal,
} from '../common/graph-ux-journeys-policy-helper';
import type { UxJourneysCapability } from '../common/capabilities/ux-journeys.capabilities';
import {
  UX_JOURNEYS_CAPABILITY_GRANTS,
  type UxJourneysCapabilityGrantPort,
} from './ux-journeys-capability-grants.port';
import type {
  UxJourneysCreateSupportHandoffDto,
  UxJourneysReconcileSupportHandoffDto,
  UxJourneysSupportHandoffDto,
  UxJourneysSupportHandoffListQueryDto,
  UxJourneysSupportHandoffPageDto,
} from './dto/ux-journeys-support-handoff.dto';
import {
  auditSupportHandoffRefusal,
  type SupportHandoffActor,
} from './support-handoffs-audit.helper';
import {
  supportHandoffDigest,
  toSupportHandoffDto,
  type SupportHandoffRow,
} from './support-handoffs-view.helper';
import {
  insertSupportHandoff,
  intentReusedConflict,
  reconcileSupportHandoff,
  replayOrRefuse,
  supportHandoffNotFound,
} from './support-handoffs-write.helper';

/**
 * BP-MANUAL-SUPPORT-HANDOFF-001 (feature 41 FR-013). Every read and write
 * predicates tenant AND the leaf school in which the caller holds the
 * capability grant (Prisma runs as service_role and bypasses RLS). Grants are
 * deny-by-default (OWNER-GRANT-001): until a grant source exists every call
 * is refused and audited.
 */
@Injectable()
export class SupportHandoffsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(UX_JOURNEYS_CAPABILITY_GRANTS)
    private readonly grants: UxJourneysCapabilityGrantPort,
  ) {}

  async create(
    actor: SupportHandoffActor,
    dto: UxJourneysCreateSupportHandoffDto,
  ): Promise<UxJourneysSupportHandoffDto> {
    const granted = await this.grantedLeaf(actor, 'support.handoff.create');
    const verdict = decideHandoffCreate({
      actorGrantedOrganizationId: granted,
      requestedOrganizationId: dto.organization_id,
      requestedEffects: [],
    });
    if (!verdict.ok) return this.refuse(actor, 'create', verdict.refusal);

    const leaf = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: actor.tenantId },
      select: { id: true },
    });
    if (!leaf) return this.refuse(actor, 'create', 'cross_scope');

    const digest = supportHandoffDigest(dto);
    const existing = await this.findByIntent(actor.tenantId, dto);
    if (existing) {
      return this.view(replayOrRefuse(existing, actor, digest));
    }
    try {
      const row = await this.prisma.$transaction((tx) =>
        insertSupportHandoff(tx, actor, dto, digest),
      );
      return this.view(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.findByIntent(actor.tenantId, dto);
        if (raced) return this.view(replayOrRefuse(raced, actor, digest));
        // The intent is bound to a handoff in another leaf: never disclose it.
        throw intentReusedConflict();
      }
      throw error;
    }
  }

  async list(
    actor: SupportHandoffActor,
    query: UxJourneysSupportHandoffListQueryDto,
  ): Promise<UxJourneysSupportHandoffPageDto> {
    const granted = await this.grantedLeaf(actor, 'support.handoff.read');
    if (granted === null) {
      return this.refuse(actor, 'read', 'actor_not_verified');
    }
    if (granted !== query.organization_id) {
      return this.refuse(actor, 'read', 'cross_scope');
    }
    const limit = query.limit ?? 25;
    const rows = (await this.prisma.support_handoffs.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: granted,
        ...(query.state ? { state: query.state } : {}),
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    })) as SupportHandoffRow[];
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const now = Date.now();
    return {
      data: page.map((r) => toSupportHandoffDto(r, now)),
      meta: {
        limit,
        has_more: hasMore,
        next_cursor: hasMore ? (page.at(-1)?.id ?? null) : null,
        complete: !hasMore,
      },
    };
  }

  async reconcile(
    actor: SupportHandoffActor,
    handoffId: string,
    dto: UxJourneysReconcileSupportHandoffDto,
  ): Promise<UxJourneysSupportHandoffDto> {
    const granted = await this.grantedLeaf(actor, 'support.handoff.reconcile');
    if (granted === null) {
      return this.refuse(actor, 'reconcile', 'actor_not_verified');
    }
    const row = await this.prisma.$transaction((tx) =>
      reconcileSupportHandoff(tx, actor, granted, handoffId, dto),
    );
    return this.view(row);
  }

  private grantedLeaf(
    actor: SupportHandoffActor,
    capability: UxJourneysCapability,
  ): Promise<string | null> {
    return this.grants.grantedOrganizationId(
      actor.tenantId,
      actor.userId,
      capability,
    );
  }

  private findByIntent(
    tenantId: string,
    dto: UxJourneysCreateSupportHandoffDto,
  ): Promise<SupportHandoffRow | null> {
    return this.prisma.support_handoffs.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        intent_id: dto.intent_id,
      },
    }) as Promise<SupportHandoffRow | null>;
  }

  private view(row: SupportHandoffRow): UxJourneysSupportHandoffDto {
    return toSupportHandoffDto(row, Date.now());
  }

  /** Audit the refusal without identifiers, then fail closed. */
  private async refuse(
    actor: SupportHandoffActor,
    operation: 'create' | 'read' | 'reconcile',
    reason: HandoffRefusal,
  ): Promise<never> {
    await auditSupportHandoffRefusal(this.prisma, actor, operation, reason);
    if (reason === 'cross_scope') throw supportHandoffNotFound();
    throw new DomainException(
      ErrorCode.SUPPORT_HANDOFF_ACTOR_NOT_VERIFIED,
      'You are not a verified support actor for this school',
    );
  }
}
