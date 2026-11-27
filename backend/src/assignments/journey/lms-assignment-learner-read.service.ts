import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  resolveJourneyAssignment,
  resolveJourneyLearner,
} from '../lms-assignment-journey.helper';
import { resolveLearnerPublishedVersion } from './lms-assignment-learner-read.helper';
import { listLearnerAttempts } from './lms-assignment-attempt-list.helper';
import {
  LMS_JOURNEY_FILE_STATE_PORT,
  type LmsJourneyFileStatePort,
} from './lms-assignment-file-state.port';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';

/**
 * US-64.2 / FR-004: learner reads of the exact published version and of the learner's own
 * attempts. Attempts are created, submitted and withdrawn only by feature 65's /lms attempt
 * services (DC-1); this service never writes one.
 */
@Injectable()
export class LmsAssignmentLearnerReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_JOURNEY_FILE_STATE_PORT)
    private readonly files: LmsJourneyFileStatePort,
  ) {}

  async publishedVersion(
    tenantId: string,
    userId: string,
    assignmentId: string,
  ) {
    const scope = await resolveJourneyAssignment(
      this.prisma,
      tenantId,
      assignmentId,
    );
    const { studentId } = await resolveJourneyLearner(
      this.prisma,
      scope,
      userId,
    );
    return resolveLearnerPublishedVersion(this.prisma, scope, studentId);
  }

  async listMine(
    tenantId: string,
    userId: string,
    assignmentId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ) {
    const scope = await resolveJourneyAssignment(
      this.prisma,
      tenantId,
      assignmentId,
    );
    const { studentId } = await resolveJourneyLearner(
      this.prisma,
      scope,
      userId,
    );
    return listLearnerAttempts(this.prisma, this.files, {
      scope,
      studentId,
      principalId: userId,
      limit: query.limit,
      cursor: query.cursor,
    });
  }
}
