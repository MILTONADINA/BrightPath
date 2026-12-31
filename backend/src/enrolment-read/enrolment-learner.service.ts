import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENTS_LIST_SELECT } from '../students/students-list-select';
import { withMembershipClasses } from './student-list.helper';
import type {
  EnrolmentLearnerPageDto,
  EnrolmentLearnerQueryDto,
} from './dto/enrolment-learner.dto';

@Injectable()
export class EnrolmentLearnerService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    actorId: string,
    schools: string[],
    query: EnrolmentLearnerQueryDto,
  ): Promise<EnrolmentLearnerPageDto> {
    const profile = await this.prisma.profiles.findFirst({
      where: { tenant_id: tenantId, id: actorId },
      select: { organization_id: true, school_id: true },
    });
    const school =
      profile?.organization_id ??
      profile?.school_id ??
      (schools.length === 1 ? schools[0] : null);
    if (!profile || !school || !schools.includes(school)) {
      throw new ForbiddenException(
        'A current school with an enrolment grant is required.',
      );
    }
    const { cursor, limit = 50, search } = query;
    const binding = {
      endpoint: 'GET /enrolment/learners',
      keyKind: 'id' as const,
      filter: { search, limit },
      tenantId,
      schoolIds: [school],
    };
    const after = decodeListCursorId(cursor, binding);
    const scope = { tenant_id: tenantId, organization_id: school };
    const where: Prisma.studentsWhereInput = { ...scope, deleted_at: null };
    if (search) {
      const match = { contains: search, mode: Prisma.QueryMode.insensitive };
      where.OR = [
        { first_name: match },
        { last_name: match },
        { admission_number: match },
      ];
    }
    return this.prisma.$transaction(
      async (tx) => {
        const legacy = STUDENTS_LIST_SELECT.student_enrollments;
        const rows = await tx.students.findMany({
          where: after ? { ...where, id: { gt: after } } : where,
          orderBy: { id: 'asc' },
          take: limit + 1,
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            current_status: true,
            student_enrollments: {
              select: legacy.select,
              where: {
                ...legacy.where,
                tenant_id: tenantId,
                class_sections: { tenant_id: tenantId, classes: { is: scope } },
              },
            },
          },
        });
        const current = await withMembershipClasses(
          tx,
          tenantId,
          rows.slice(0, limit),
        );
        const total = await tx.students.count({ where });
        const data = current.map(
          ({ current_status, student_enrollments, ...identity }) => {
            // Do not guess a class when several years are in force.
            const names = new Set(
              student_enrollments.map(
                (row) => row.class_sections.classes?.name,
              ),
            );
            return {
              ...identity,
              status: current_status,
              current_class: names.size === 1 ? ([...names][0] ?? null) : null,
            };
          },
        );
        return {
          pagination: 'LIVE_KEYSET' as const,
          next_cursor:
            rows.length > limit
              ? encodeListCursor(rows[limit - 1].id, binding)
              : null,
          data,
          total,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
