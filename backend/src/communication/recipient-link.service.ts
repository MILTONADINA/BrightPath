import {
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
import { ACTIVE_STATES, establishDigest } from './recipient-link-rules.helper';
import { establishRecipientLinkTx } from './recipient-link-establish.helper';
import { changeRecipientLinkWithIntent } from './recipient-link-change.helper';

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
    sessionId: string | null = null,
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
      sessionId,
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
    sessionId: string | null = null,
  ) {
    const row = await this.prisma.comm_recipient_relationships.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) throw new NotFoundException('Recipient relationship not found');
    await this.assertLearnerInScope(tenantId, row.learner_ref, scope);

    // FR-026: one intent per change; a repeat replays the first result.
    return changeRecipientLinkWithIntent(this.prisma, {
      tenantId,
      actorId,
      sessionId,
      id,
      row,
      dto,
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
