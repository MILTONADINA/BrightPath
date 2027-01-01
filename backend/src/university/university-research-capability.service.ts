import { Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  AuthoritySourceResolver,
  type ResearchAct,
} from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Prisma } from '@prisma/client';
import { lockAndProveFactor } from './research-act-fence.helper';
import type { ResearchActorContext } from './research-actor-context.helper';
import { RESEARCH_CAPABILITY_IDS } from '../common/capabilities/research-supervision.capabilities';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  isCapabilityGrantCurrent,
  type ResearchCapability,
} from './research-capability.helper';
import { governanceResourceEnded } from './panels/research-governance-read.helper';

type Caller = Pick<UniversityAuthorizationContext, 'tenantId' | 'userId'>;

/**
 * UniversityResearchCapabilityService - FR-001 / FR-007. Denies, before any
 * effect, a research write whose actor does not hold the named capability in
 * the project's school. The denial is audited without the protected payload.
 */
@Injectable()
export class UniversityResearchCapabilityService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sources?: AuthoritySourceResolver,
  ) {}

  /**
   * Non-throwing check: true only for a current recorded grant in the school,
   * or a school nomination the authority source accepts (feature 30 FR-058).
   */
  async holdsCapability(
    context: Caller,
    capability: ResearchCapability,
    organizationId: string,
    act?: ResearchAct,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { tenantId, userId } = context;
    // Closed vocabulary: an id outside the catalogue is never held (fail closed).
    if (!(RESEARCH_CAPABILITY_IDS as readonly string[]).includes(capability)) {
      return false;
    }
    const grants = await (
      tx ?? this.prisma
    ).research_capability_grants.findMany({
      where: {
        tenant_id: tenantId,
        user_id: userId,
        organization_id: organizationId,
        capability,
      },
      take: 100,
    });
    const nowMs = Date.now();
    // FR-031: a recorded revocation is terminal for the grant row it names.
    for (const grant of grants) {
      if (
        isCapabilityGrantCurrent(grant, organizationId, nowMs) &&
        !(await governanceResourceEnded(db, tenantId, organizationId, grant.id))
      )
        return true;
    }
    const named = await this.sources?.holdsResearchCapability(
      context,
      capability,
      organizationId,
      act,
      tx,
    );
    return named === true;
  }

  /**
   * FR-038: inside the writing transaction, after the school's lock, this
   * session's second factor and the live capability are read again. A refusal
   * here wrote nothing, so the idempotency key stays free.
   */
  async fence(
    tx: Prisma.TransactionClient,
    context: ResearchActorContext,
    capability: ResearchCapability,
    organizationId: string,
    act?: ResearchAct,
  ): Promise<void> {
    await lockAndProveFactor(tx, context, organizationId);
    const held = await this.holdsCapability(
      context,
      capability,
      organizationId,
      act,
      tx,
    );
    if (held) return;
    throw Object.assign(
      new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'The research capability for this action is not granted',
        { missingCapability: capability },
      ),
      { provenNoEffect: true },
    );
  }

  async requireCapability(
    context: Caller,
    capability: ResearchCapability,
    organizationId: string,
    act?: ResearchAct,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const held = await this.holdsCapability(
      context,
      capability,
      organizationId,
      act,
      db,
    );
    if (!held) await this.refuse(context, capability, organizationId);
  }

  /**
   * FR-064: an approval needs a stored drafter and is never the drafter's own,
   * whatever grant row or nomination the caller holds.
   */
  async requireIndependentApproval(
    context: UniversityAuthorizationContext,
    capability: ResearchCapability,
    organizationId: string,
    drafterId: string | null,
  ): Promise<void> {
    if (!drafterId) {
      return this.refuse(
        context,
        capability,
        organizationId,
        'DRAFTER_UNKNOWN',
      );
    }
    if (drafterId === context.userId) {
      return this.refuse(
        context,
        capability,
        organizationId,
        'DRAFTER_CANNOT_APPROVE',
      );
    }
    await this.requireCapability(context, capability, organizationId, {
      drafterId,
    });
  }

  /** The denial is audited without the protected payload. */
  private async refuse(
    context: Caller,
    capability: ResearchCapability,
    organizationId: string,
    reason?: 'DRAFTER_UNKNOWN' | 'DRAFTER_CANNOT_APPROVE',
  ): Promise<never> {
    const { tenantId, userId } = context;
    await this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.authority.denied',
        resource_type: 'research_capability',
        resource_id: null,
        school_id: organizationId,
        changes: { capability },
        status: 'denied',
      },
    });
    throw new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'The research capability for this action is not granted',
      { missingCapability: capability, ...(reason ? { reason } : {}) },
    );
  }
}
