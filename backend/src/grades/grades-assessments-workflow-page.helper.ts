import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toCursorPage } from '../common/keyset-pagination.helper';
import {
  cappedListWindow,
  type CappedListPage,
} from './grades-capped-list.helper';

/**
 * One keyset page of the assessment approval/workflow list, scoped by the
 * caller-built `where`. The page and the workflow stats count the same rows,
 * and `meta.total` is an exact count on that where (INV-TRUTH-004).
 */
export async function workflowAssessmentPage(
  prisma: PrismaService,
  where: Prisma.assessmentsWhereInput,
  page?: CappedListPage,
) {
  const { limit, take, cursorArgs } = cappedListWindow(page);
  const [rows, total] = await Promise.all([
    prisma.assessments.findMany({
      where,
      select: {
        id: true,
        name: true,
        type: true,
        status: true,
        workflow_status: true,
        is_published: true,
        max_marks: true,
        due_date: true,
        created_at: true,
        subjects: { select: { name: true } },
        classes: { select: { name: true } },
        terms: { select: { name: true } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...cursorArgs,
      take,
    }),
    prisma.assessments.count({ where }),
  ]);
  const { data, meta } = toCursorPage(rows, limit, total);
  return {
    data: data.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      status: r.status ?? 'draft',
      workflow_status: r.workflow_status ?? r.status ?? 'draft',
      is_published: r.is_published,
      max_marks: r.max_marks,
      due_date: r.due_date,
      created_at: r.created_at,
      subject_name: r.subjects?.name ?? null,
      class_name: r.classes?.name ?? null,
      term_name: r.terms?.name ?? null,
    })),
    meta,
  };
}
