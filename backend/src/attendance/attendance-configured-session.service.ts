import { ForbiddenException, Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAuthorizedAttendanceClassOrganization } from './attendance-class-ownership.helper';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_OPEN_INTENT_MIGRATION,
} from './attendance-intent.helper';
import {
  ConfiguredSessionView,
  parseSessionDate,
  toConfiguredSessionView,
} from './attendance-configured-session.helper';
import {
  OpenRequest,
  createOpenAggregate,
  existingOpenAsView,
  openByIntent,
} from './attendance-configured-session-open.helper';
import {
  type AttendanceReadAuthority,
  listConfiguredSessions,
  listSessionRoster,
  readScopedSession,
} from './attendance-configured-session-read.helper';
import { type CursorPage } from './attendance-page.helper';
import {
  ConfiguredRosterQueryDto,
  ConfiguredSessionsQueryDto,
  OpenConfiguredSessionDto,
} from './dto/attendance-configured-session.dto';

/**
 * Configured attendance sessions (BP-ATTENDANCE-SESSION-001, FR-017).
 * One aggregate per (tenant, cohort, date, configured session). Every learner
 * starts UNMARKED; the aggregate stamps the policy and roster versions.
 */
@Injectable()
export class AttendanceConfiguredSessionService {
  constructor(private readonly prisma: PrismaService) {}

  open(
    actorId: string,
    tenantId: string,
    roles: string[],
    dto: OpenConfiguredSessionDto,
  ): Promise<ConfiguredSessionView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_OPEN_INTENT_MIGRATION,
      async () => {
        const sessionDate = parseSessionDate(dto.session_date);
        // The school is the cohort's own school; only an actor authorized for the
        // cohort gets past this point.
        const organizationId =
          await resolveAuthorizedAttendanceClassOrganization(
            this.prisma,
            actorId,
            dto.cohort_id,
            tenantId,
            roles,
          );
        if (!organizationId) {
          throw new ForbiddenException(
            'Attendance class is outside your scope',
          );
        }
        const req: OpenRequest = {
          tenantId,
          organizationId,
          cohortId: dto.cohort_id,
          sessionDate,
          configuredSessionId: dto.configured_session_id,
        };
        const replay = await openByIntent(this.prisma, dto.intent_id, req);
        if (replay) return replay;
        // A duplicate day/session returns the one existing aggregate; it is never
        // overwritten and no second aggregate is created.
        const existing = await existingOpenAsView(this.prisma, req);
        if (existing) return existing;
        return createOpenAggregate(this.prisma, actorId, dto.intent_id, req);
      },
    );
  }

  list(
    actorId: string,
    tenantId: string,
    authority: AttendanceReadAuthority,
    query: ConfiguredSessionsQueryDto,
  ): Promise<CursorPage<ConfiguredSessionView>> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_OPEN_INTENT_MIGRATION,
      () =>
        listConfiguredSessions(
          this.prisma,
          actorId,
          tenantId,
          authority,
          query,
        ),
    );
  }

  get(
    actorId: string,
    tenantId: string,
    authority: AttendanceReadAuthority,
    sessionId: string,
  ): Promise<ConfiguredSessionView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_OPEN_INTENT_MIGRATION,
      async () =>
        toConfiguredSessionView(
          await readScopedSession(
            this.prisma,
            actorId,
            tenantId,
            authority,
            sessionId,
          ),
        ),
    );
  }

  roster(
    actorId: string,
    tenantId: string,
    authority: AttendanceReadAuthority,
    sessionId: string,
    query: ConfiguredRosterQueryDto,
  ): Promise<CursorPage<{ learner_id: string; status: string }>> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_OPEN_INTENT_MIGRATION,
      () =>
        listSessionRoster(
          this.prisma,
          actorId,
          tenantId,
          authority,
          sessionId,
          query,
        ),
    );
  }
}
