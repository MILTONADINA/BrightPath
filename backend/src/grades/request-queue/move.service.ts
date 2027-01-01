import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { refuse, type QueueActor } from './actor';
import { requireMover } from './authorize';
import type {
  MoveTranscriptRequestDto,
  TranscriptRequestMoveViewDto,
} from './dto';
import { stepAllowed } from './steps';

const unsafe = <T extends Error>(error: T): T =>
  Object.assign(error, { provenNoEffect: true });

/** The one writer of a request's step, kept apart from the audited-free reads. */
@Injectable()
export class TranscriptRequestMoveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async move(
    actor: QueueActor,
    requestId: string,
    dto: MoveTranscriptRequestDto,
  ): Promise<TranscriptRequestMoveViewDto> {
    const school = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`
        SELECT id FROM public.transcript_requests
        WHERE id = ${requestId}::uuid AND tenant_id = ${actor.tenantId}::uuid
          AND organization_id = ${actor.organizationId}::uuid
        FOR UPDATE`);
      await requireMover(tx, actor);
      const request = await tx.transcript_requests.findFirst({
        where: { ...school, id: requestId },
        select: { status: true, requested_by: true, student_id: true },
      });
      if (!request)
        throw unsafe(new NotFoundException('Transcript request not found'));
      const stored = await tx.transcript_request_moves.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (stored) {
        if (
          stored.organization_id !== actor.organizationId ||
          stored.actor_id !== actor.actorId ||
          stored.request_id !== requestId ||
          stored.from_status !== dto.from_status ||
          stored.to_status !== dto.to_status
        )
          throw unsafe(
            new ConflictException({
              code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
              message: 'This intent was used for another change.',
            }),
          );
        return { id: requestId, status: stored.to_status };
      }
      const learner = await tx.students.findFirst({
        where: { tenant_id: actor.tenantId, id: request.student_id },
        select: { profile_id: true },
      });
      if (
        request.requested_by === actor.actorId ||
        learner?.profile_id === actor.actorId
      )
        throw refuse('You cannot decide your own transcript request.');
      if (
        request.status !== dto.from_status ||
        !stepAllowed(dto.from_status, dto.to_status)
      )
        throw unsafe(
          new ConflictException({
            code: 'STATE_CONFLICT',
            message: 'This request changed or cannot take that step.',
          }),
        );
      await tx.transcript_requests.updateMany({
        where: { ...school, id: requestId, status: dto.from_status },
        data: {
          status: dto.to_status,
          processed_by: actor.actorId,
          processed_at: new Date(),
        },
      });
      await tx.transcript_request_moves.create({
        data: {
          ...school,
          request_id: requestId,
          intent_id: dto.intent_id,
          actor_id: actor.actorId,
          from_status: dto.from_status,
          to_status: dto.to_status,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'UPDATE',
          resourceType: 'TranscriptRequest',
          resourceId: requestId,
          changes: { from: dto.from_status, to: dto.to_status },
        },
        { tx },
      );
      return { id: requestId, status: dto.to_status };
    });
  }
}
