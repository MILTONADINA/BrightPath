import { Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_CONFIGURED_FEATURE,
  ATTENDANCE_CORRECTIONS_MIGRATION,
} from './attendance-intent.helper';
import type { AttendanceReadAuthority } from './attendance-configured-session-read.helper';
import {
  readCommittedSession,
  type CommittedSessionView,
} from './attendance-commit-read.helper';
import type { ConfiguredRosterQueryDto } from './dto/attendance-configured-session.dto';

/**
 * Read of a session's committed register (feature-31 FR-010, BP-ATTENDANCE-CORRECT-001):
 * the commit_id and each learner's current version_no, so the portal can offer a
 * correction against the right base. Rules and predicates live in
 * attendance-commit-read.helper.ts.
 */
@Injectable()
export class AttendanceCommitReadService {
  constructor(private readonly prisma: PrismaService) {}

  committed(
    actorId: string,
    tenantId: string,
    authority: AttendanceReadAuthority,
    sessionId: string,
    query: ConfiguredRosterQueryDto,
  ): Promise<CommittedSessionView> {
    return requireAppliedSchema(
      ATTENDANCE_CONFIGURED_FEATURE,
      ATTENDANCE_CORRECTIONS_MIGRATION,
      () =>
        readCommittedSession(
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
