import { ForbiddenException, Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assignmentPage,
  conductLearnerNames,
  conductRecordLabel,
} from './conduct-assignment-page.helper';
import type { ConductReader } from './conduct-authority-mandate.helper';
import { currentResponsibilities } from './conduct-own-safety.helper';
import { DRAFT_FAMILY } from './conduct-assignment-record.helper';
import type {
  ConductDraftKind,
  ConductDraftListQueryDto,
} from './conduct-assignment.dto';
import { withReviewState } from './conduct-measure-review.helper';
import type { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

/** Lists of the two-person assignments; none carries anything of an allegation. */
@Injectable()
export class ConductAssignmentReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  /** Drafts waiting for the second person. */
  async drafts(
    reader: ConductReader,
    school: string,
    query: ConductDraftListQueryDto,
  ) {
    await this.requireFamily(reader, school, query.kind);
    return assignmentPage(
      this.prisma,
      reader,
      { organization_id: school, kind: query.kind, approved_at: null },
      query,
    );
  }

  /** Who is responsible now for which learner's measure. */
  async responsibilities(
    reader: ConductReader,
    school: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    await this.requireFamily(reader, school, 'MEASURE');
    return assignmentPage(
      this.prisma,
      reader,
      { organization_id: school, ...LIVE },
      query,
    );
  }

  /** The reader's own responsibilities; nobody else's are ever answered. */
  async mine(
    reader: ConductReader & { impersonated: boolean },
    school: string | null,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    if (reader.impersonated)
      throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
    // The acting school narrows the list; without one nothing is answered.
    const current = school
      ? await currentResponsibilities(
          this.prisma,
          reader.tenantId,
          school,
          reader.userId,
        )
      : [];
    return assignmentPage(
      this.prisma,
      reader,
      { subject_user_id: reader.userId, id: { in: current } },
      query,
    );
  }

  /** Conduct records of one school a purpose grant may name, to pick from. */
  async records(
    reader: ConductReader,
    school: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    await this.requireFamily(reader, school, 'PURPOSE');
    const limit = query.limit ?? 20;
    const rows = await this.prisma.behavior_incidents.findMany({
      where: {
        tenant_id: reader.tenantId,
        deleted_at: null,
        students: { tenant_id: reader.tenantId, organization_id: school },
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: { id: true, student_id: true, incident_date: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const scanned = rows.slice(0, limit);
    const names = await conductLearnerNames(
      this.prisma,
      reader.tenantId,
      scanned.map((row) => row.student_id),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: scanned.map((row) => ({
        id: row.id,
        label: conductRecordLabel(names.get(row.student_id), row.incident_date),
      })),
      nextCursor: rows.length > limit ? scanned[scanned.length - 1].id : null,
    };
  }

  /** Measures in force at one school, to pick from. */
  async measures(
    reader: ConductReader,
    school: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    await this.requireFamily(reader, school, 'MEASURE');
    const limit = query.limit ?? 20;
    const now = new Date();
    const rows = await this.prisma.conduct_protective_measures.findMany({
      where: {
        tenant_id: reader.tenantId,
        organization_id: school,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const scanned = rows.slice(0, limit);
    const views = await withReviewState(
      this.prisma,
      reader.tenantId,
      school,
      scanned,
      now,
    );
    const names = await conductLearnerNames(
      this.prisma,
      reader.tenantId,
      scanned.map((row) => row.student_id),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: views.flatMap((view, i) =>
        view.status === 'ended' || new Date(view.expires_at) <= now
          ? []
          : [
              {
                id: view.id,
                learner_name: names.get(scanned[i].student_id) ?? null,
                action: view.action,
                review_by: view.review_by,
              },
            ],
      ),
      nextCursor: rows.length > limit ? scanned[scanned.length - 1].id : null,
    };
  }

  private async requireFamily(
    reader: ConductReader,
    school: string,
    kind: ConductDraftKind,
  ) {
    // Refuses a support impersonation session too, with the registered codes.
    await this.named.requireNamedApprover(
      school,
      DRAFT_FAMILY[kind],
      reader.userId,
    );
  }
}

const LIVE = {
  kind: 'MEASURE',
  approved_at: { not: null },
  ended_at: null,
} as const;
