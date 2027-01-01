import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import { applicantIdentity } from './applicant-identity.helper';
import {
  QUEUE_CASE_SELECT,
  caseQueueItem,
} from './tertiary-admission-read.helper';
import { keysetPage } from './tertiary-page.helper';
import { schoolProgrammeWhere } from './tertiary-school-programme.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

/** The paged references the admission screens pick from, and one case by id. */
@Injectable()
export class TertiaryAdmissionListsService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(actor: TertiaryActor, organizationId: string) {
    return resolveTertiaryCtx(this.prisma, actor, organizationId);
  }

  async offerings(actor: TertiaryActor, query: TertiaryPageQueryDto) {
    const ctx = await this.ctx(actor, query.organization_id);
    return keysetPage(
      (p) =>
        this.prisma.tertiary_programme_offerings.findMany({
          where: { ...scopeWhere(ctx), status: 'published' },
          select: {
            id: true,
            title: true,
            programme_ref: true,
            audience: true,
          },
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
  }

  async programmes(actor: TertiaryActor, query: TertiaryPageQueryDto) {
    const ctx = await this.ctx(actor, query.organization_id);
    return keysetPage(
      (p) =>
        this.prisma.academic_programs.findMany({
          where: schoolProgrammeWhere(ctx),
          select: { id: true, name: true, code: true },
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
  }

  /** The school's own active learners who hold an account. */
  async applicants(actor: TertiaryActor, query: TertiaryPageQueryDto) {
    const ctx = await this.ctx(actor, query.organization_id);
    const page = await keysetPage(
      (p) =>
        this.prisma.students.findMany({
          where: {
            ...scopeWhere(ctx),
            deleted_at: null,
            current_status: 'active',
            profile_id: { not: null },
          },
          select: { id: true, first_name: true, last_name: true },
          ...p,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    return {
      data: page.data.map((row) => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
      })),
      next_cursor: page.next_cursor,
    };
  }

  async oneCase(actor: TertiaryActor, id: string, organizationId: string) {
    const ctx = await this.ctx(actor, organizationId);
    const row = await this.prisma.tertiary_admission_cases.findFirst({
      where: { id, ...scopeWhere(ctx) },
      select: QUEUE_CASE_SELECT,
    });
    if (!row) throw tertiaryNotFound('Application');
    if ((await applicantIdentity(this.prisma, ctx, row)) === 'self')
      throw new ForbiddenException();
    const [offering, enrolment] = await Promise.all([
      this.prisma.tertiary_programme_offerings.findFirst({
        where: { ...scopeWhere(ctx), id: row.offering_id },
        select: { programme_ref: true, title: true },
      }),
      this.prisma.tertiary_enrolments.findFirst({
        where: { ...scopeWhere(ctx), case_id: id },
        select: { id: true },
      }),
    ]);
    return caseQueueItem(
      row,
      ctx.actorId,
      offering ?? undefined,
      enrolment?.id,
    );
  }
}
