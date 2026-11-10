import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  ChangeRecipientLinkDto,
  EstablishRecipientLinkDto,
  RecipientLinkAction,
  RecipientLinkPurpose,
} from './dto/comm-recipient-link.dto';

const ACTIVE_STATES = ['established', 'narrowed'];
const OPEN_STATES = ['established', 'narrowed', 'disputed'];

/**
 * The next state for an action, or null when the transition is refused. A revoked
 * relationship is closed; a disputed one is only suspended, never reopened here.
 */
export function nextRecipientLinkState(
  action: RecipientLinkAction,
  current: string,
): string | null {
  if (current === 'revoked') return null;
  if (action === 'dispute') return current === 'disputed' ? null : 'disputed';
  if (action === 'narrow') return 'narrowed';
  return 'revoked';
}

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001, BP-COMMS-RECIPIENT-LINK-AC-001).
 * Establishes, disputes, narrows and revokes purpose-specific recipient
 * relationships. Every query predicates on tenant; the learner must sit inside the
 * actor's school scope. Changes are compare-and-set on version, and each one writes
 * its audit row in the same transaction.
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
    const digest = createHash('sha256')
      .update(
        JSON.stringify([
          dto.learner_ref,
          dto.person_ref,
          dto.purpose,
          from.toISOString(),
        ]),
      )
      .digest('hex');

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
      await this.audit(tx, tenantId, actorId, 'CREATE', row.id, {
        purpose: row.purpose,
        state: row.state,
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

    let effectiveTo: Date | null = row.effective_to;
    if (dto.action === 'narrow') {
      if (!dto.effective_to) {
        throw new BadRequestException('RECIPIENT_LINK_NARROW_REQUIRES_END');
      }
      const end = new Date(dto.effective_to);
      const beforeCurrent = !row.effective_to || end < row.effective_to;
      if (end <= row.effective_from || !beforeCurrent) {
        throw new BadRequestException('RECIPIENT_LINK_NARROW_OUTSIDE_INTERVAL');
      }
      effectiveTo = end;
    } else if (dto.action === 'revoke') {
      effectiveTo =
        !row.effective_to || row.effective_to > now ? now : row.effective_to;
    }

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
      await this.audit(tx, tenantId, actorId, 'UPDATE', id, {
        action: dto.action,
        state,
        version: dto.base_version + 1,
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

  private async audit(
    tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
    tenantId: string,
    actorId: string,
    action: string,
    resourceId: string,
    changes: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action,
        resource_type: 'comm_recipient_relationship',
        resource_id: resourceId,
        changes,
        status: 'success',
      },
    });
  }
}
