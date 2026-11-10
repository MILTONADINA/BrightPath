import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  ChangeRecipientLinkDto,
  EstablishRecipientLinkDto,
  RecipientLinkPurpose,
} from './dto/comm-recipient-link.dto';
import {
  ACTIVE_STATES,
  auditRecipientLink,
  establishDigest,
  nextRecipientLinkEnd,
  nextRecipientLinkState,
  OPEN_STATES,
} from './recipient-link-rules.helper';

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001, BP-COMMS-RECIPIENT-LINK-AC-001).
 * Establish, dispute, narrow and revoke purpose-specific relationships. Tenant and
 * learner school scope on every query; compare-and-set changes; audit in-transaction.
 */
@Injectable()
export class RecipientLinkService {
  constructor(private readonly prisma: PrismaService) {}

  async assertLearnerInScope(
    tenantId: string,
    learnerId: string,
    scope: ActorOrganizationScope,
  ): Promise<void> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException(
        'Recipient relationship learner is unavailable',
      );
    }
  }

  async establish(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: EstablishRecipientLinkDto,
  ) {
    await this.assertLearnerInScope(tenantId, dto.learner_ref, scope);
    const guardian = await this.prisma.guardians.findFirst({
      where: { id: dto.person_ref, tenant_id: tenantId },
      select: { id: true },
    });
    if (!guardian)
      throw new NotFoundException('Recipient person is unavailable');

    const from = new Date(dto.effective_from);
    const digest = establishDigest(dto, from);

    return this.prisma.$transaction(async (tx) => {
      const replay = await tx.comm_recipient_relationships.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (replay) {
        if (replay.request_digest !== digest) {
          throw new ConflictException('RECIPIENT_LINK_INTENT_REUSED');
        }
        return replay;
      }
      const overlap = await tx.comm_recipient_relationships.findFirst({
        where: {
          tenant_id: tenantId,
          learner_ref: dto.learner_ref,
          person_ref: dto.person_ref,
          purpose: dto.purpose,
          state: { in: OPEN_STATES },
          OR: [{ effective_to: null }, { effective_to: { gt: from } }],
        },
        select: { id: true },
      });
      if (overlap) throw new ConflictException('RECIPIENT_LINK_OVERLAP');

      const row = await tx.comm_recipient_relationships.create({
        data: {
          tenant_id: tenantId,
          learner_ref: dto.learner_ref,
          person_ref: dto.person_ref,
          purpose: dto.purpose,
          state: 'established',
          effective_from: from,
          version: 1,
          intent_id: dto.intent_id,
          request_digest: digest,
          actor_id: actorId,
        },
      });
      await auditRecipientLink(tx, {
        tenantId,
        actorId,
        action: 'CREATE',
        resourceId: row.id,
        changes: { purpose: row.purpose, state: row.state },
      });
      return row;
    });
  }

  async change(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    id: string,
    dto: ChangeRecipientLinkDto,
  ) {
    const row = await this.prisma.comm_recipient_relationships.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) throw new NotFoundException('Recipient relationship not found');
    await this.assertLearnerInScope(tenantId, row.learner_ref, scope);

    const now = new Date();
    const state = nextRecipientLinkState(dto.action, row.state);
    if (!state) throw new ConflictException('RECIPIENT_LINK_STATE_REFUSED');
    const effectiveTo = nextRecipientLinkEnd(
      dto.action,
      row,
      dto.effective_to,
      now,
    );

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.comm_recipient_relationships.updateMany({
        where: { id, tenant_id: tenantId, version: dto.base_version },
        data: {
          state,
          effective_to: effectiveTo,
          version: { increment: 1 },
          updated_at: now,
        },
      });
      if (result.count !== 1) {
        throw new ConflictException('RECIPIENT_LINK_VERSION_CONFLICT');
      }
      await auditRecipientLink(tx, {
        tenantId,
        actorId,
        action: 'UPDATE',
        resourceId: id,
        changes: {
          action: dto.action,
          state,
          version: dto.base_version + 1,
        },
      });
      return tx.comm_recipient_relationships.findFirst({
        where: { id, tenant_id: tenantId },
      });
    });
  }

  /**
   * The delayed-dispatch recheck: a relationship is dispatchable only while it is
   * active and its effective interval covers the instant. Disputed, narrowed-away
   * and revoked relationships are not dispatchable.
   */
  async isDispatchable(
    tenantId: string,
    learnerRef: string,
    personRef: string,
    purpose: RecipientLinkPurpose,
    at: Date = new Date(),
  ): Promise<boolean> {
    const match = await this.prisma.comm_recipient_relationships.findFirst({
      where: {
        tenant_id: tenantId,
        learner_ref: learnerRef,
        person_ref: personRef,
        purpose,
        state: { in: ACTIVE_STATES },
        effective_from: { lte: at },
        OR: [{ effective_to: null }, { effective_to: { gt: at } }],
      },
      select: { id: true },
    });
    return match !== null;
  }
}
