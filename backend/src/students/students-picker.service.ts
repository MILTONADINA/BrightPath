import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../common/bound-list-cursor.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  listReaderOf,
  studentListScopeWhere,
} from '../common/student-list-scope.helper';

export const STUDENT_PICKER_ENDPOINT = 'GET /students/picker';

export interface StudentPickerCaller {
  readonly userId: string;
  readonly tenantId: string;
  readonly organizationScope?: ActorOrganizationScope;
  readonly authorizedRoleRows?: Parameters<
    typeof listReaderOf
  >[1]['authorizedRoleRows'];
  readonly grantedSchoolIds?: readonly string[];
}

/**
 * Feature 31 FR-048: the learner picker's read, one keyset page in admission
 * number order, under the same school predicate as the learner list.
 */
@Injectable()
export class StudentsPickerService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    caller: StudentPickerCaller,
    query: {
      readonly search?: string;
      readonly limit?: number;
      readonly cursor?: string;
    },
  ) {
    const { userId, tenantId, ...reader } = caller;
    const limit = query.limit ?? 50;
    const search = query.search?.trim() || undefined;
    const binding = {
      endpoint: STUDENT_PICKER_ENDPOINT,
      keyKind: 'id' as const,
      filter: { search, userId },
      tenantId,
      schoolIds: reader.grantedSchoolIds ?? null,
    };
    const after = decodeListCursorId(query.cursor, binding);
    const scope = await studentListScopeWhere(
      this.prisma,
      tenantId,
      listReaderOf(userId, reader),
    );
    const matches: Prisma.studentsWhereInput[] = [scope];
    if (search) {
      const contains = { contains: search, mode: 'insensitive' as const };
      matches.push({
        OR: [
          { first_name: contains },
          { last_name: contains },
          { admission_number: contains },
        ],
      });
    }
    const where: Prisma.studentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      AND: matches,
    };
    if (after) {
      // The seek starts after the last learner, read under the same predicate.
      const last = await this.prisma.students.findFirst({
        where: { AND: [where, { id: after }] },
        select: { admission_number: true },
      });
      if (last)
        matches.push({
          OR: [
            { admission_number: { gt: last.admission_number } },
            { admission_number: last.admission_number, id: { gt: after } },
          ],
        });
    }
    const rows = await this.prisma.students.findMany({
      where,
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
      },
      orderBy: [{ admission_number: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        rows.length > limit
          ? encodeListCursor(items[items.length - 1].id, binding)
          : null,
    };
  }
}
