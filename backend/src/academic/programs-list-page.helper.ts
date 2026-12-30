import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';

/** Resolves the organization filter; `schoolId` is the legacy alias. */
export function programsListOrganizationId(query: {
  organizationId?: string;
  schoolId?: string;
}): string | undefined {
  if (
    query.organizationId &&
    query.schoolId &&
    query.organizationId !== query.schoolId
  ) {
    throw new BadRequestException(
      'organizationId and schoolId must identify the same organization',
    );
  }
  return query.organizationId ?? query.schoolId;
}

/**
 * Name-ordered keyset page of programs (academic-13). `total` is a count over
 * the same where, so `meta.hasMore` and `meta.total` are authoritative and a
 * tenant with more than 100 programs is never silently truncated.
 */
export async function listProgramsPage(
  prisma: PrismaService,
  where: Prisma.programsWhereInput,
  page: AcademicListPage,
) {
  const limit = Math.min(page.limit ?? 100, 100);
  const cursor = decodeCreatedAtCursor(page.after);
  const [rows, total] = await Promise.all([
    prisma.programs.findMany({
      where,
      orderBy: [{ program_name: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
    }),
    prisma.programs.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
