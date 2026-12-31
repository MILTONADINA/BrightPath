import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import { assertJourneyStaffAuthority } from '../lms-assignment-journey.helper';
import { resolveScopedAttempt } from './lms-assignment-result.helper';
import type { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';
import type {
  LmsAssignmentJourneyLatenessFactDto,
  LmsAssignmentJourneyLatenessFactPageDto,
} from '../dto/lms-assignment-journey-lateness-facts.dto';
import { callerCursorArgs } from '../../common/keyset-pagination.helper';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

/**
 * Feature 64 US-64.4: staff read of every lateness fact version of one attempt, newest first.
 * Scope: tenant + school leaf of the attempt's assignment (Prisma bypasses RLS). Authority:
 * a current staff assignment plus assignment.lateness.review (deny by default; whether
 * assignment.grade holders may also read is an open question).
 */
@Injectable()
export class LmsAssignmentLatenessFacts {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    actorId: string,
    attemptId: string,
    query: LmsAssignmentJourneyPageQueryDto,
  ): Promise<LmsAssignmentJourneyLatenessFactPageDto> {
    const { scope, attempt } = await resolveScopedAttempt(
      this.prisma,
      tenantId,
      attemptId,
    );
    await assertJourneyStaffAuthority(
      this.prisma,
      scope,
      actorId,
      LMS_JOURNEY_CAPABILITY.LATENESS_REVIEW,
    );
    const take = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    const rows = await this.prisma.assignment_lateness_facts.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        attempt_id: attempt.id,
      },
      orderBy: [{ fact_version: 'desc' }, { id: 'asc' }],
      take: take + 1,
      ...callerCursorArgs(query.cursor),
      select: {
        id: true,
        fact_version: true,
        receipt_at: true,
        school_local_receipt: true,
        version_id: true,
        extension_version: true,
        classification: true,
        review_state: true,
        review_outcome: true,
        reason_code: true,
        created_at: true,
      },
    });
    const page = rows.slice(0, take);
    const versionIds = [...new Set(page.map((row) => row.version_id))];
    const versions = versionIds.length
      ? await this.prisma.assignment_versions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: scope.organizationId,
            id: { in: versionIds },
          },
          select: { id: true, version_no: true },
          take: MAX_LIMIT,
        })
      : [];
    const versionNo = new Map(versions.map((v) => [v.id, v.version_no]));
    return {
      data: page.map((row): LmsAssignmentJourneyLatenessFactDto => ({
        factVersion: row.fact_version,
        receiptAt: row.receipt_at.toISOString(),
        schoolLocalReceipt: row.school_local_receipt,
        versionId: row.version_id,
        versionNo: versionNo.get(row.version_id) ?? null,
        extensionVersion: row.extension_version ?? null,
        classification: row.classification,
        reviewState: row.review_state,
        reviewOutcome: row.review_outcome ?? null,
        reasonCode: row.reason_code ?? null,
        recordedAt: row.created_at.toISOString(),
      })),
      nextCursor:
        rows.length > take ? (page[page.length - 1]?.id ?? null) : null,
    };
  }
}
