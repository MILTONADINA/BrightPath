/** FR-006: the chapter's public view and its separate approval. */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { chapterImplementationClaim } from './alumni-geography.helper';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
} from './alumni-outcomes-scope.helper';
import type { AlumniOutcomesApproveChapterDto } from './dto/alumni-outcomes-geography.dto';

export const VIEW = {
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
  request_digest: string;
};

/**
 * Members are never inferred: no projection, setting or location writes a
 * member, so the view carries no member list and no implementation claim.
 */
export function view(row: ChapterRow) {
  return {
    id: row.id,
    name: row.name,
    region_level: row.region_level,
    region_code: row.region_code,
    international: row.international,
    reviewed_digest: row.request_digest,
    state: row.state,
    implementation: chapterImplementationClaim(row),
    inferred_members: 0 as const,
    wire_authority: false as const,
  };
}

export async function findChapter(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  chapterId: string,
) {
  const row = await tx.alumni_chapters.findFirst({
    where: { ...leafWhere(ctx), id: chapterId },
    select: { ...VIEW, created_by: true },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Chapter not found.',
    );
  }
  return row;
}

function conflict(): never {
  throw new DomainException(
    ErrorCode.ALUMNI_OUTCOMES_VERSION_CONFLICT,
    'The chapter changed; reload and retry.',
  );
}

export async function approveChapter(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  chapterId: string,
  dto: AlumniOutcomesApproveChapterDto,
) {
  const current = await findChapter(tx, ctx, chapterId);
  if (current.created_by === ctx.actorId) {
    throw new DomainException(
      ErrorCode.ALUMNI_CHAPTER_APPROVAL_REQUIRED,
      'A chapter needs approval by someone other than its creator.',
    );
  }
  if (current.request_digest !== dto.reviewed_digest) conflict();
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
  if (updated.count !== 1) conflict();
  await auditAlumniOutcomes(tx, ctx, 'alumni.chapter.approved', {
    type: 'alumni_chapter',
    id: chapterId,
  });
  return view({
    ...current,
    state: 'APPROVED',
    approval_ref: dto.approval_ref,
  });
}
