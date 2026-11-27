import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { recordAttendanceDecision } from './alumni-event-attendance.helper';
import { recordCheckIn } from './alumni-event-checkin.helper';
import { AlumniEventCheckInController } from './alumni-event-checkin.controller';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  publishEventVersion,
  rejectClientAudienceQuery,
} from './alumni-event-publication.helper';
import { AlumniEventPublicationController } from './alumni-event-publication.controller';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';

/**
 * The feature 48 event-operations domain helpers, driven exactly as the
 * removed duplicate route handlers drove them (POST :id/check-ins,
 * :id/attendance-decisions and :id/versions/:v/publish now belong to the
 * feature 46 handlers). Keeps the US-48.5 / US-48.6 helper requirements under
 * test; the corrections and dispatch routes still exist and are the real
 * controller methods.
 */
export function feature48EventOps(
  prisma: unknown,
  audit: unknown,
  grants: AlumniOecGrantResolver,
  ports: AlumniEventOpsPorts,
) {
  const deps = { prisma, audit } as never;
  const checkInController = new AlumniEventCheckInController(
    prisma as never,
    audit as never,
    grants,
    ports,
  );
  const publicationController = new AlumniEventPublicationController(
    prisma as never,
    audit as never,
    grants,
    ports,
  );
  return {
    async checkIn(params: { id: string }, body: never, req: RoleScopedRequest) {
      const actor = await resolveStaffActor(
        req,
        (body as { organization_id: string }).organization_id,
        grants,
      );
      return recordCheckIn(deps, ports, actor, params.id, body);
    },
    async decide(params: { id: string }, body: never, req: RoleScopedRequest) {
      const actor = await resolveStaffActor(
        req,
        (body as { organization_id: string }).organization_id,
        grants,
      );
      return recordAttendanceDecision(deps, ports, actor, params.id, body);
    },
    async publish(
      params: { id: string; v: number },
      body: never,
      query: Record<string, unknown>,
      req: RoleScopedRequest,
    ) {
      rejectClientAudienceQuery(query);
      const actor = await resolveStaffActor(
        req,
        (body as { organization_id: string }).organization_id,
        grants,
      );
      return publishEventVersion(deps, ports, actor, params.id, params.v, body);
    },
    correct: checkInController.correct.bind(checkInController),
    dispatch: publicationController.dispatch.bind(publicationController),
  };
}
