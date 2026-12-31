import { Injectable } from '@nestjs/common';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { CLASS_WITH_TEACHER_INCLUDE } from './class-teacher-select';
import { classesListWhere } from './classes-list-scope.helper';

/** The granted school's classes, one LIVE_KEYSET (class id) page at a time. */
@Injectable()
export class ClassFormClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    tenantId: string,
    grantedSchools: string[],
    limit: number,
    cursor?: string,
  ) {
    const binding: ListCursorBinding & { keyKind: 'id' } = {
      endpoint: 'GET /classes/form/classes',
      keyKind: 'id',
      filter: { principal: userId },
      tenantId,
      schoolIds: grantedSchools,
    };
    const after = decodeListCursorId(cursor, binding);
    const where = await classesListWhere(this.prisma, userId, grantedSchools);
    const rows = await this.prisma.classes.findMany({
      where: { ...where, ...(after ? { id: { gt: after } } : {}) },
      orderBy: { id: 'asc' },
      take: limit + 1,
      include: {
        ...CLASS_WITH_TEACHER_INCLUDE,
        class_sections: {
          select: {
            _count: {
              select: {
                student_enrollments: {
                  where: {
                    deleted_at: null,
                    status: { in: ENROLLED_STATUSES },
                  },
                },
              },
            },
          },
        },
      },
    });
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit).map(({ class_sections, ...row }) => ({
      ...row,
      _count: {
        student_enrollments: (class_sections ?? []).reduce(
          (sum, section) => sum + section._count.student_enrollments,
          0,
        ),
      },
    }));
    return {
      data,
      pagination: 'LIVE_KEYSET' as const,
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore
          ? encodeListCursor(data[data.length - 1].id, binding)
          : null,
      },
    };
  }
}
