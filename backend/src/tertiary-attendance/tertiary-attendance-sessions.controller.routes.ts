import type { RoleScopedRequest } from '../auth/roles.guard';
import { tertiaryAttendanceActor as actorOf } from './tertiary-attendance-sessions-flow.helper';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import * as batchDtos from './dto/session-batch.dto';
import * as correctionDtos from './dto/session-correction.dto';
import * as queryDtos from './dto/session-query.dto';

/** Handler bodies of TertiaryAttendanceSessionsController, moved unchanged apart from the receiver. */
export function draft(
  sessions: TertiaryAttendanceSessionsService,
  req: RoleScopedRequest,
  dto: batchDtos.TertiaryAttendanceSessionBatchDraftDto,
  key?: string,
) {
  return sessions.draftBatch(actorOf(req, dto.organization_id), dto, key);
}

export function publish(
  sessions: TertiaryAttendanceSessionsService,
  req: RoleScopedRequest,
  id: string,
  dto: batchDtos.TertiaryAttendanceSessionBatchPublishDto,
  key?: string,
) {
  return sessions.publishBatch(actorOf(req, dto.organization_id), id, dto, key);
}

export function list(
  sessions: TertiaryAttendanceSessionsService,
  req: RoleScopedRequest,
  query: queryDtos.TertiaryAttendanceSessionsQueryDto,
) {
  return sessions.listSessions(actorOf(req, query.organization_id), query);
}

export function correct(
  sessions: TertiaryAttendanceSessionsService,
  req: RoleScopedRequest,
  id: string,
  dto: correctionDtos.TertiaryAttendanceSessionCorrectionDto,
  key?: string,
) {
  return sessions.correctSession(
    actorOf(req, dto.organization_id),
    id,
    dto,
    key,
  );
}

export function roster(
  sessions: TertiaryAttendanceSessionsService,
  req: RoleScopedRequest,
  id: string,
  query: queryDtos.TertiaryAttendanceRosterQueryDto,
) {
  return sessions.openRoster(actorOf(req, query.organization_id), id, query);
}
