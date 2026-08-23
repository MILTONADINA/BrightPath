import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';

export interface TimetableEntriesPageQuery {
  page?: number;
  limit?: number;
  after?: string;
}

const ENTRY_INCLUDE = {
  class_sections: true,
  subjects: { select: SUBJECT_APPLIED_SELECT },
  staff: { select: STAFF_IDENTITY_SELECT },
  timetables: true,
} satisfies Prisma.timetable_entriesInclude;

export async function listTimetableEntriesPage(
  prisma: PrismaService,
  where: Prisma.timetable_entriesWhereInput,
  query: TimetableEntriesPageQuery,
) {
  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const orderBy: Prisma.timetable_entriesOrderByWithRelationInput[] = [
    { created_at: 'desc' },
    { id: 'desc' },
  ];

  if (query.page !== undefined) {
    const page = query.page;
    const [data, total] = await Promise.all([
      prisma.timetable_entries.findMany({
        where,
        include: ENTRY_INCLUDE,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.timetable_entries.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  const cursor = decodeCreatedAtCursor(query.after);
  const [rows, total] = await Promise.all([
    prisma.timetable_entries.findMany({
      where,
      include: ENTRY_INCLUDE,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    prisma.timetable_entries.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
