/**
 * Feature 31 US-31.8: the paged reads of the release screen, each bound to the
 * tenant and to schools the caller's grant holds.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { ReleaseAccess } from './report-card-release.guard';
import {
  readRecipients,
  readRun,
  type RunScope,
} from './report-card-release.recipients';

@Injectable()
export class ReportCardReleaseReadService {
  constructor(private readonly prisma: PrismaService) {}

  /** Issued runs of the held schools, keyed by term and class section. */
  async runs(access: ReleaseAccess, after: string | undefined, limit = 25) {
    const [term, section] = after?.split(':') ?? [];
    const rows = await this.prisma.report_card_issues.groupBy({
      by: ['organization_id', 'term_id', 'class_section_id'],
      where: {
        tenant_id: access.tenantId,
        organization_id: { in: access.schools },
        publication_state: 'PUBLISHED',
        ...(term && section
          ? {
              OR: [
                { term_id: { gt: term } },
                { term_id: term, class_section_id: { gt: section } },
              ],
            }
          : {}),
      },
      orderBy: [{ term_id: 'asc' }, { class_section_id: 'asc' }],
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const tenant_id = access.tenantId;
    const [terms, sections] = await Promise.all([
      this.prisma.terms.findMany({
        where: { tenant_id, id: { in: page.map((r) => r.term_id) } },
        select: { id: true, name: true },
        take: limit,
      }),
      this.prisma.class_sections.findMany({
        where: { tenant_id, id: { in: page.map((r) => r.class_section_id) } },
        select: { id: true, name: true },
        take: limit,
      }),
    ]);
    const last = page[page.length - 1];
    return {
      data: page.map((r) => ({
        organization_id: r.organization_id,
        term_id: r.term_id,
        class_section_id: r.class_section_id,
        term_name: terms.find((t) => t.id === r.term_id)?.name ?? '',
        class_section_name:
          sections.find((s) => s.id === r.class_section_id)?.name ?? '',
      })),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rows.length > limit ? `${last.term_id}:${last.class_section_id}` : null,
    };
  }

  /** One page of learners, the run's version and its newest draft. */
  async recipients(
    access: ReleaseAccess,
    scope: RunScope,
    after: string | undefined,
    limit = 25,
  ) {
    const run = await readRun(this.prisma, scope);
    const rest = run.issues.filter((i) => !after || i.student_id > after);
    const page = rest.slice(0, limit);
    const draft = await this.prisma.report_card_releases.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        term_id: scope.termId,
        class_section_id: scope.classSectionId,
      },
      orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
    });
    return {
      version: run.version,
      learner_count: run.issues.length,
      data: await readRecipients(this.prisma, scope, page, new Date()),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rest.length > limit ? page[page.length - 1].student_id : null,
      draft: draft
        ? {
            id: draft.id,
            state: draft.state,
            version: draft.version,
            drafted_by_you: draft.drafted_by === access.actorId,
          }
        : null,
    };
  }

  async outcomes(
    access: ReleaseAccess,
    id: string,
    after: string | undefined,
    limit = 25,
  ) {
    const tenant_id = access.tenantId;
    const organizationId = access.organizationId;
    const release = await this.prisma.report_card_releases.findFirst({
      where: {
        id,
        tenant_id,
        organization_id: organizationId,
        state: 'RELEASED',
      },
      select: { id: true },
    });
    if (!release)
      throw new NotFoundException({ code: 'REPORT_CARD_RUN_NOT_FOUND' });
    const rows = await this.prisma.report_card_release_outcomes.findMany({
      where: {
        tenant_id,
        organization_id: organizationId,
        release_id: id,
        ...(after ? { student_id: { gt: after } } : {}),
      },
      orderBy: { student_id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const students = await this.prisma.students.findMany({
      where: {
        tenant_id,
        organization_id: organizationId,
        id: { in: page.map((r) => r.student_id) },
        deleted_at: null,
      },
      select: { id: true, first_name: true, last_name: true },
      take: limit,
    });
    return {
      data: page.map((r) => {
        const s = students.find((x) => x.id === r.student_id);
        return {
          student_id: r.student_id,
          name: s ? `${s.first_name} ${s.last_name}` : null,
          outcome: r.outcome,
          reason: r.reason,
          guardian_count: r.guardian_ids.length,
        };
      }),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rows.length > limit ? page[page.length - 1].student_id : null,
    };
  }
}
