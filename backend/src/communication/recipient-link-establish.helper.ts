import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { beforeWrite } from '../common/errors/before-write.helper';
import { assertDispatchGrantNow } from './recipient-link-grant.helper';
import { linkableGuardians } from './recipient-link-guardian.helper';
import type { EstablishRecipientLinkDto } from './dto/comm-recipient-link.dto';
import { auditRecipientLink, OPEN_STATES } from './recipient-link-rules.helper';

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-AC-001). The establish
 * transaction. The learner row is locked FOR UPDATE before the replay and overlap
 * checks, so two concurrent establishes for the same learner serialize and exactly
 * one commits. The database has no exclusion constraint here (btree_gist is not
 * established in this repository), so the parent-row lock is the overlap guard.
 */
export async function establishRecipientLinkTx(
  prisma: Pick<PrismaService, '$transaction'>,
  args: {
    tenantId: string;
    actorId: string;
    sessionId: string | null;
    dto: EstablishRecipientLinkDto;
    from: Date;
    digest: string;
  },
) {
  const { tenantId, actorId, sessionId, dto, from, digest } = args;
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT id FROM public.students
        WHERE id = ${dto.learner_ref}::uuid AND tenant_id = ${tenantId}::uuid
        FOR UPDATE`,
    );
    if (locked.length !== 1) {
      throw new ForbiddenException(
        'Recipient relationship learner is unavailable',
      );
    }
    await beforeWrite(() =>
      assertDispatchGrantNow(
        tx,
        { tenantId, actorId, sessionId },
        dto.learner_ref,
      ),
    );
    const replay = await tx.comm_recipient_relationships.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest || replay.actor_id !== actorId) {
        throw new ConflictException('RECIPIENT_LINK_INTENT_REUSED');
      }
      return replay;
    }
    const linkable = await linkableGuardians(tx, tenantId, dto.learner_ref);
    if (!linkable.has(dto.person_ref)) {
      throw Object.assign(
        new ForbiddenException('RECIPIENT_LINK_GUARDIAN_NOT_LINKED'),
        { provenNoEffect: true },
      );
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
