import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { examClockFor } from '../university/university-exam-clock.helper';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import type {
  ExamArrangementApproval,
  ExamArrangementDraft,
} from './dto/exam-accommodations.dto';
import {
  registrations,
  lockedRegistration,
  latestRequest,
} from './exam-registration-scope';

@Injectable()
export class ExamAccommodationsService {
  constructor(private readonly db: PrismaService) {}
  async list(
    actor: AccommodationActor,
    draft: string[],
    approval: string[],
    after?: string,
  ) {
    const rows = await registrations(this.db, actor, undefined, after);
    return {
      data: rows.map(({ id, label, school }) => ({
        id,
        label,
        canDraft: draft.includes(school),
        canApprove: approval.includes(school),
      })),
      pagination: 'LIVE_KEYSET' as const,
    };
  }
  detail(actor: AccommodationActor, id: string) {
    return this.db.$transaction(async (tx) => {
      const scope = await lockedRegistration(tx, actor, id);
      const request = await latestRequest(tx, scope);
      if (!request) return { own: false, approved: false };
      const approved =
        await tx.university_exam_accommodation_decisions.findFirst({
          where: { ...scope.where, intent_id: request.id },
          select: { id: true },
        });
      return {
        request_id: request.id,
        reason: request.reason.slice(scope.prefix.length),
        own: request.requested_by === actor.actorId,
        approved: !!approved,
      };
    });
  }
  async draft(
    actor: AccommodationActor,
    id: string,
    dto: ExamArrangementDraft,
  ) {
    const clock = await examClockFor(this.db, actor.tenantId);
    return this.db.$transaction(async (tx) => {
      const scope = await lockedRegistration(tx, actor, id);
      const where = { ...scope.where, intent_id: dto.intent_id };
      const reason = scope.prefix + dto.reason.trim();
      const replay = await tx.university_exam_arrangement_requests.findFirst({
        where,
      });
      if (replay) {
        if (replay.requested_by !== actor.actorId || replay.reason !== reason)
          throw new ConflictException();
        return { id: replay.id };
      }
      const prior = await latestRequest(tx, scope);
      const created_at = new Date(
        Math.max(Date.now(), (prior?.created_at.getTime() ?? 0) + 1),
      );
      return tx.university_exam_arrangement_requests.create({
        data: {
          ...where,
          reason,
          created_at,
          requested_by: actor.actorId,
          requested_instant: clock.registered_instant,
          local_time: clock.registered_local_time,
          clock_timezone: clock.clock_timezone,
        },
        select: { id: true },
      });
    });
  }
  approve(actor: AccommodationActor, id: string, dto: ExamArrangementApproval) {
    return this.db.$transaction(async (tx) => {
      const scope = await lockedRegistration(tx, actor, id);
      const request = await latestRequest(tx, scope);
      if (!request || request.id !== dto.request_id)
        throw new ConflictException('Review the latest request.');
      if (request.requested_by === actor.actorId)
        throw new ForbiddenException('A different approver is required.');
      const decisions = tx.university_exam_accommodation_decisions;
      const prior = await decisions.findFirst({
        where: scope.where,
        orderBy: { decision_version: 'desc' },
        select: {
          id: true,
          intent_id: true,
          recorded_by: true,
          operational_adjustments: true,
          decision_version: true,
        },
      });
      // The immutable request id is the approval intent, never a client-generated second vote.
      if (prior?.intent_id === request.id) {
        if (
          prior.recorded_by !== actor.actorId ||
          prior.operational_adjustments.join() !==
            dto.operational_adjustments.join()
        )
          throw new ConflictException();
        return { id: prior.id };
      }
      return decisions.create({
        data: {
          ...scope.where,
          decision_version: (prior?.decision_version ?? 0) + 1,
          decision_status: 'approved',
          operational_adjustments: dto.operational_adjustments,
          reason: 'Approved arrangement request',
          intent_id: request.id,
          recorded_by: actor.actorId,
        },
        select: { id: true },
      });
    });
  }
}
