import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';
import { assertNoLegacyFileUrls } from '../assignments/journey/lms-assignment-journey-admission.guard';
import { LmsAssignmentAttemptService } from '../assignments/journey/lms-assignment-attempt.service';
import {
  type LegacySubmitOutcome,
  submitThroughJourney,
} from '../assignments/journey/legacy/lms-assignment-legacy-submit.helper';

/**
 * LmsSubmissionsService — POST /lms/assignments/:id/submit after the Feature 64 cutover.
 *
 * Feature 64 Risks: "One shared attempt service; the LMS route delegates to it". This
 * service no longer owns a write: it delegates to LmsAssignmentAttemptService through the
 * same submitThroughJourney function as POST /assignments/:id/submit, so both routes
 * produce one numbered, version-bound attempt with intent_id + Idempotency-Key and the
 * five-outcome set (FR-006). The legacy assignment_submissions row is dual-written only for
 * read compatibility with file_urls always empty (FR-007). Late work is recorded as a
 * lateness fact and routed to review, never refused or penalised (FR-012, LB-07-VALUES).
 *
 * Tenant and learner come from the verified principal (FR-013); the attempt service
 * predicates tenant, school leaf and current class enrolment on every read and write.
 */
@Injectable()
export class LmsSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: LmsAssignmentAttemptService,
  ) {}

  /** Submit the caller's own work for an assignment as one journey attempt. */
  async submit(
    tenantId: string,
    userId: string,
    assignmentId: string,
    dto: SubmitAssignmentDto,
    idempotencyHeader?: string,
  ): Promise<LegacySubmitOutcome> {
    // FR-007: free-form file URLs are denied; only opaque file ids attach (journey route).
    assertNoLegacyFileUrls(dto.file_urls);
    return submitThroughJourney(this.prisma, this.attempts, {
      tenantId,
      userId,
      assignmentId,
      intentId: dto.intent_id,
      text: dto.submission_text ?? null,
      idempotencyHeader,
    });
  }
}
