import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { OutcomeRunner } from './alumni-outcome-act.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  boundedLimit,
  leafWhere,
} from './alumni-outcomes-scope.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import {
  approveChapter,
  findChapter,
  view,
  VIEW,
} from './alumni-chapter-approval.helper';
import type {
  AlumniOutcomesApproveChapterDto,
  AlumniOutcomesChapterListQueryDto,
  AlumniOutcomesCreateChapterDto,
} from './dto/alumni-outcomes-geography.dto';

/** FR-006 / FR-008: separately approved chapters with purpose grants. */
@Injectable()
export class AlumniChaptersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    ctx: AlumniOutcomesContext,
    dto: AlumniOutcomesCreateChapterDto,
  ) {
    const { intent_id, organization_id, ...chapter } = dto;
    void organization_id;
    const digest = requestDigest(chapter);
    const prior = await this.prisma.alumni_chapters.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select: VIEW,
    });
    if (assertFaithfulReplay(prior, digest) && prior) return view(prior);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.alumni_chapters.create({
          data: {
            ...leafWhere(ctx),
            ...chapter,
            state: 'PENDING_APPROVAL',
            intent_id,
            request_digest: digest,
            created_by: ctx.actorId,
          },
          select: VIEW,
        });
        await auditAlumniOutcomes(
          tx,
          ctx,
          'alumni.chapter.created',
          {
            type: 'alumni_chapter',
            id: row.id,
          },
          { region_level: row.region_level, international: row.international },
        );
        return view(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.alumni_chapters.findFirst({
        where: { ...leafWhere(ctx), intent_id },
        select: VIEW,
      });
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      return view(raced);
    }
  }

  /** Approval is a separate act by someone other than the creator. */
  async approve(
    ctx: AlumniOutcomesContext,
    chapterId: string,
    dto: AlumniOutcomesApproveChapterDto,
    run: OutcomeRunner,
  ) {
    return this.prisma.$transaction((tx) =>
      run(
        tx,
        async () => ({
          resultId: chapterId,
          value: await approveChapter(tx, ctx, chapterId, dto),
        }),
        async () => view(await findChapter(tx, ctx, chapterId)),
      ),
    );
  }

  async list(
    ctx: AlumniOutcomesContext,
    query: AlumniOutcomesChapterListQueryDto,
  ) {
    const limit = boundedLimit(query.limit);
    const rows = await this.prisma.alumni_chapters.findMany({
      where: {
        ...leafWhere(ctx),
        ...(query.after && { id: { gt: query.after } }),
      },
      select: VIEW,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(view),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
