import type { mentorship_relationships } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  alumniDmAudit,
  leafWhere,
  replayOrCreate,
} from './alumni-dm-write.helper';
import type { AlumniMentorshipExitDto } from './dto/alumni-mentorship.dto';

/**
 * Exit write of AlumniMentorshipRelationshipService.exit (after authorization):
 * ends the relationship under CAS; REASSIGN also reopens the learner request.
 */
export function endMentorshipRelationship(
  prisma: PrismaService,
  scope: AlumniDmScope,
  rel: Pick<mentorship_relationships, 'id' | 'version' | 'request_id'>,
  dto: AlumniMentorshipExitDto,
) {
  return replayOrCreate(
    () =>
      prisma.mentorship_relationship_exits.findFirst({
        where: { ...leafWhere(scope), intent_id: dto.intent_id },
      }),
    () =>
      prisma.$transaction(async (tx) => {
        const ended = await tx.mentorship_relationships.updateMany({
          where: { ...leafWhere(scope), id: rel.id, version: rel.version },
          data: {
            state: 'ENDED',
            version: { increment: 1 },
            updated_at: new Date(),
          },
        });
        if (ended.count !== 1) {
          throw new DomainException(
            ErrorCode.MENTORSHIP_VERSION_CONFLICT,
            'The relationship changed.',
          );
        }
        if (dto.mode === 'REASSIGN') {
          await tx.mentorship_requests.updateMany({
            where: { ...leafWhere(scope), id: rel.request_id },
            data: { state: 'OPEN', version: { increment: 1 } },
          });
        }
        const row = await tx.mentorship_relationship_exits.create({
          data: {
            ...leafWhere(scope),
            relationship_id: rel.id,
            actor_id: scope.actorId,
            mode: dto.mode,
            reason_code: dto.reason_code,
            intent_id: dto.intent_id,
          },
        });
        await alumniDmAudit(
          tx,
          scope,
          'mentorship.relationship.ended',
          'mentorship_relationship',
          rel.id,
          {
            mode: dto.mode,
          },
        );
        return row;
      }),
  );
}

/**
 * The complaint answer (FR-006: responses expose ids and states only, never
 * the summary). The first write and an intent replay both answer through it,
 * so a replay returns the original result (feature 45: "Duplicate request |
 * idempotency hit | original result").
 */
export function complaintView(row: {
  id: string;
  routed_to: string;
  state: string;
}) {
  return { id: row.id, routed_to: row.routed_to, state: row.state };
}
