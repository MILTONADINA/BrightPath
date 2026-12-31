import { Inject, Injectable } from '@nestjs/common';
import { toIdCursorPage } from '../../common/id-cursor-page.helper';
import { drafterNames } from '../../departments/school-records/drafter-names.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { studentRecordPageArgs } from '../students-record-page.helper';
import {
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { versionContent } from './learner-record-content.helper';
import { versionView } from './learner-record.view';
import { LearnerRecordRefusal } from './learner-record.refusal';
import type { LearnerRecordFamily } from './learner-record.types';

/** FR-017: versions, for those who draft or publish them in their school. */
@Injectable()
export class LearnerRecordListService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LEARNER_RECORD_AUTHORITY)
    private readonly authority: LearnerRecordAuthorityPort,
  ) {}

  async list(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
    query: { student_id?: string; limit?: number; cursor?: string },
  ) {
    const schools = await this.schoolsOf(tenantId, actorUserId, family);
    if (schools.length === 0) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.AUTHORITY.NOT_GRANTED');
    }
    const where = {
      tenant_id: tenantId,
      organization_id: { in: schools },
      family,
      student_id: query.student_id,
    };
    const { limit, take, cursorArgs } = studentRecordPageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.learner_record_versions.findMany({
        where,
        include: { publication: true },
        orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
        take,
        ...cursorArgs,
      }),
      this.prisma.learner_record_versions.count({ where }),
    ]);
    const { data, meta } = toIdCursorPage(rows, limit, total);
    const content = await this.contentOf(family, {
      tenant_id: tenantId,
      organization_id: { in: schools },
      version_id: { in: data.map((row) => row.id) },
    });
    const review = await this.reviewOf(family, tenantId, schools, data);
    return {
      data: data.map((row) => ({
        ...versionView(row),
        reason: row.reason,
        drafted_by: row.drafted_by,
        drafted_at: row.drafted_at,
        published_at: row.publication?.published_at ?? null,
        content: content.get(row.id),
        ...(row.publication ? {} : review(row)),
      })),
      meta,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /**
   * FR-023: who drafted each draft of the page and the published version it
   * would follow, inside the same schools.
   */
  private async reviewOf(
    family: LearnerRecordFamily,
    tenantId: string,
    schools: string[],
    page: {
      record_id: string;
      drafted_by: string;
      publication: object | null;
    }[],
  ) {
    const drafts = page.filter((row) => !row.publication);
    const records = [...new Set(drafts.map((row) => row.record_id))];
    const current = records.length
      ? await this.prisma.learner_record_versions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: { in: schools },
            family,
            record_id: { in: records },
            publication: { is: {} },
          },
          select: { id: true, record_id: true, record_version: true },
          orderBy: [{ record_id: 'asc' }, { record_version: 'desc' }],
          distinct: ['record_id'],
          take: records.length,
        })
      : [];
    const [names, content] = await Promise.all([
      drafterNames(
        this.prisma,
        tenantId,
        schools,
        drafts.map((row) => row.drafted_by),
      ),
      this.contentOf(family, {
        tenant_id: tenantId,
        organization_id: { in: schools },
        version_id: { in: current.map((row) => row.id) },
      }),
    ]);
    const inForce = new Map(current.map((row) => [row.record_id, row]));
    return (row: { record_id: string; drafted_by: string }) => {
      const now = inForce.get(row.record_id);
      return {
        drafted_by_name: names.get(row.drafted_by),
        ...(now && {
          in_force: {
            version: now.record_version,
            content: content.get(now.id),
          },
        }),
      };
    };
  }

  /**
   * The family's content rows of one page, by version. The reads stay in this
   * class so the wire-contract inventory sees which date columns it returns.
   */
  private async contentOf(
    family: LearnerRecordFamily,
    where: {
      tenant_id: string;
      organization_id: { in: string[] };
      version_id: { in: string[] };
    },
  ) {
    const take = where.version_id.in.length;
    const rows =
      family === 'student-achievement'
        ? await this.prisma.learner_achievement_details.findMany({
            where,
            take,
          })
        : family === 'student-certificate'
          ? await this.prisma.learner_certificate_details.findMany({
              where,
              take,
            })
          : await this.prisma.learner_team_membership_details.findMany({
              where,
              take,
            });
    return new Map(rows.map((row) => [row.version_id, versionContent(row)]));
  }

  /**
   * The schools whose versions the caller may read, derived by the server: the
   * one they draft for, and those holding this family that named them.
   */
  private async schoolsOf(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
  ): Promise<string[]> {
    const drafting = await this.authority.draftingSchoolId(
      tenantId,
      actorUserId,
      family,
    );
    const holding = await this.prisma.learner_record_versions.findMany({
      where: { tenant_id: tenantId, family },
      select: { organization_id: true },
      distinct: ['organization_id'],
      take: 500,
    });
    const schools = new Set(drafting ? [drafting] : []);
    for (const id of new Set(holding.map((row) => row.organization_id))) {
      if (await this.authority.isNamedApprover(id, family, actorUserId)) {
        schools.add(id);
      }
    }
    return [...schools];
  }
}
