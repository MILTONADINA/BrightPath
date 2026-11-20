import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideEventChange } from './graph-activities-policy-helper';
import type { LeafScope } from './activities-facts.port';
import {
  parseEventWindow,
  replayEventVersion,
  type ChangeScheduleInput,
  type ScheduleInput,
} from './activities-event-window.helper';
import {
  findActivityInScope,
  isUniqueViolation,
  writeActivityAudit,
} from './activities-leaf.helper';

/**
 * FR-003: schedule versions. A change is an append to activity_event_versions
 * guarded by an optimistic base_version; a stale base is refused and the prior
 * version survives. Scheduling writes only event rows and audit (no enrolment,
 * transport, consent or publication row is created here).
 */
@Injectable()
export class ActivitiesEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async scheduleEvent(
    scope: LeafScope,
    actorUserId: string,
    activityId: string,
    input: ScheduleInput,
  ) {
    await findActivityInScope(this.prisma, scope, activityId);
    const window = parseEventWindow(input);
    const replay = await this.prisma.activity_event_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        intent_id: input.intent_id,
        organization_id: scope.organizationId,
      },
    });
    if (replay) return replayEventVersion(replay, window, actorUserId);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const event = await tx.activity_events.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            activity_id: activityId,
            current_version: 1,
            status: 'scheduled',
          },
        });
        const version = await tx.activity_event_versions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            event_id: event.id,
            version: 1,
            supersedes_version: null,
            starts_at: window.starts,
            ends_at: window.ends,
            location: input.location ?? null,
            created_by: actorUserId,
            intent_id: input.intent_id,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'activity.event.scheduled',
          resourceType: 'activity_event',
          resourceId: event.id,
          status: 'success',
          changes: { version: 1 },
        });
        return {
          event_id: event.id,
          version: version.version,
          starts_at: window.starts,
          ends_at: window.ends,
        };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.activity_event_versions.findFirst({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          intent_id: input.intent_id,
        },
      });
      if (raced) return replayEventVersion(raced, window, actorUserId);
      throw error;
    }
  }

  async changeEvent(
    scope: LeafScope,
    actorUserId: string,
    eventId: string,
    input: ChangeScheduleInput,
  ) {
    const event = await this.prisma.activity_events.findFirst({
      where: {
        id: eventId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    const window = parseEventWindow(input);
    const replay = await this.prisma.activity_event_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        intent_id: input.intent_id,
        organization_id: scope.organizationId,
      },
    });
    if (replay) return replayEventVersion(replay, window, actorUserId, eventId);

    const decision = decideEventChange({
      baseVersion: input.base_version,
      currentVersion: event.current_version,
    });
    if (!decision.allowed) {
      await writeActivityAudit(this.prisma, {
        scope,
        actorUserId,
        action: 'activity.event.change_refused',
        resourceType: 'activity_event',
        resourceId: eventId,
        status: 'refused',
        changes: { code: decision.code, base_version: input.base_version },
      });
      throw new DomainException(
        decision.code,
        'The event changed after you opened it.',
        {
          current_version: event.current_version,
        },
      );
    }

    const next = input.base_version + 1;
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.activity_events.updateMany({
        where: {
          id: eventId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          current_version: input.base_version,
        },
        data: { current_version: next },
      });
      if (moved.count !== 1) {
        throw new DomainException(
          ErrorCode.ACTIVITY_STALE_BASE_VERSION,
          'The event changed after you opened it.',
        );
      }
      const version = await tx.activity_event_versions.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          event_id: eventId,
          version: next,
          supersedes_version: input.base_version,
          starts_at: window.starts,
          ends_at: window.ends,
          location: input.location ?? null,
          created_by: actorUserId,
          intent_id: input.intent_id,
        },
      });
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.event.changed',
        resourceType: 'activity_event',
        resourceId: eventId,
        status: 'success',
        changes: { version: next, supersedes_version: input.base_version },
      });
      return {
        event_id: eventId,
        version: version.version,
        starts_at: window.starts,
        ends_at: window.ends,
      };
    });
  }
}
