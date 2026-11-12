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
} from './recipient-link-rules.helper';
import { establishRecipientLinkTx } from './recipient-link-establish.helper';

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
    return establishRecipientLinkTx(this.prisma, {
      tenantId,
      actorId,
      dto,
      from,
      digest,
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
