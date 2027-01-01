import { Injectable } from '@nestjs/common';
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
import { chapterImplementationClaim } from './alumni-geography.helper';
import type {
  AlumniOutcomesApproveChapterDto,
  AlumniOutcomesChapterListQueryDto,
  AlumniOutcomesCreateChapterDto,
} from './dto/alumni-outcomes-geography.dto';

const VIEW = {
  id: true,
  name: true,
  region_level: true,
  region_code: true,
  international: true,
  state: true,
  approval_ref: true,
  request_digest: true,
} as const;

type ChapterRow = {
  id: string;
  name: string;
  region_level: string;
  region_code: string;
  international: boolean;
  state: string;
  approval_ref: string | null;
};

/**
 * Members are never inferred: no projection, setting or location writes a
 * member, so the view carries no member list and no implementation claim.
 */
function view(row: ChapterRow) {
  return {
    id: row.id,
    name: row.name,
    region_level: row.region_level,
    region_code: row.region_code,
    international: row.international,
    state: row.state,
    implementation: chapterImplementationClaim(row),
    inferred_members: 0 as const,
    wire_authority: false as const,
  };
}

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
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.alumni_chapters.findFirst({
        where: { ...leafWhere(ctx), id: chapterId },
        select: { ...VIEW, created_by: true },
      });
      if (!current) {
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Chapter not found.',
        );
      }
      if (current.created_by === ctx.actorId) {
        throw new DomainException(
          ErrorCode.ALUMNI_CHAPTER_APPROVAL_REQUIRED,
          'A chapter needs approval by someone other than its creator.',
        );
      }
      if (current.state === 'APPROVED') return view(current);
      const updated = await tx.alumni_chapters.updateMany({
        where: { ...leafWhere(ctx), id: chapterId, state: 'PENDING_APPROVAL' },
        data: {
          state: 'APPROVED',
          approval_ref: dto.approval_ref,
          approved_by: ctx.actorId,
          approved_at: new Date(),
          updated_at: new Date(),
        },
      });
      if (updated.count !== 1) {
        throw new DomainException(
          ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT,
          'The chapter changed; reload and retry.',
        );
      }
      await auditAlumniOutcomes(tx, ctx, 'alumni.chapter.approved', {
        type: 'alumni_chapter',
        id: chapterId,
      });
      return view({
        ...current,
        state: 'APPROVED',
        approval_ref: dto.approval_ref,
      });
    });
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
      pagination: 'LIVE_KEYSET' as const,
    };
  }
}
