/**
 * Feature 77 FR-025 (owner-decisions record O81): the institution's thesis
 * figures and lists, read from research_thesis_submissions only. Old
 * thesis_submissions rows are neither read nor imported.
 *
 * One thesis is one research project with a submission, so each statement
 * starts from the project's version 1 row. Every statement predicates the
 * tenant and, for a school-scoped caller, the school of the project's current
 * programme (FR-022).
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  THESES,
  thesisSelect,
  thesisView,
  thesisWhere,
  type ThesisFilter,
  type ThesisRow,
} from './university-thesis-sql.helper';

type Reader = Pick<PrismaService, '$queryRaw'>;
export type { ThesisFilter } from './university-thesis-sql.helper';

export async function countTheses(
  prisma: Reader,
  filter: ThesisFilter,
): Promise<number> {
  const rows = await prisma.$queryRaw<{ total: number }[]>(
    Prisma.sql`SELECT count(*)::int AS total ${THESES} ${thesisWhere(filter)}`,
  );
  return rows[0]?.total ?? 0;
}

/** Theses, the most recently submitted version first. */
export async function findTheses(
  prisma: Reader,
  filter: ThesisFilter,
  window: { readonly skip: number; readonly take: number },
) {
  const rows = await prisma.$queryRaw<ThesisRow[]>(
    thesisSelect(
      filter,
      Prisma.sql`LIMIT ${window.take} OFFSET ${window.skip}`,
    ),
  );
  return rows.map(thesisView);
}
