import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ALUMNI_EMPLOYMENT_ORDER } from './alumni-employment-order';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { alumniStudentScopeWhere } from './alumni-organization-scope.helper';
import { redactAlumniContactPage } from './alumni-community-capability.helper';

export interface AlumniListQuery {
  graduationYear?: number;
  search?: string;
  limit?: number;
  after?: string;
}

interface AlumniCursor {
  graduationYear: number;
  id: string;
}

function encodeCursor(cursor: AlumniCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

function decodeCursor(value: string): AlumniCursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<AlumniCursor>;
    if (
      !Number.isInteger(parsed.graduationYear) ||
      typeof parsed.id !== 'string'
    ) {
      throw new Error('invalid cursor shape');
    }
    return { graduationYear: parsed.graduationYear as number, id: parsed.id };
  } catch {
    throw new BadRequestException('Invalid alumni cursor');
  }
}

export async function listAlumniPage(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  query: AlumniListQuery = {},
) {
  const limit = query.limit ?? 50;
  const where: Prisma.alumniWhereInput = {
    tenant_id: tenantId,
    ...alumniStudentScopeWhere(scope),
  };
  const and: Prisma.alumniWhereInput[] = [];
  if (query.graduationYear) where.graduation_year = query.graduationYear;
  const searchTerms = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];
  for (const term of searchTerms) {
    and.push({
      // FR-002 (feature 45): contact points are never searchable. The former
      // current_email match let a search term confirm a private address; it
      // lives in a purpose-bound partition and is matched by no list/search.
      OR: [
        {
          students: {
            is: {
              OR: [
                { first_name: { contains: term, mode: 'insensitive' } },
                { last_name: { contains: term, mode: 'insensitive' } },
                {
                  admission_number: {
                    contains: term,
                    mode: 'insensitive',
                  },
                },
              ],
            },
          },
        },
      ],
    });
  }
  if (query.after) {
    const cursor = decodeCursor(query.after);
    and.push({
      OR: [
        { graduation_year: { lt: cursor.graduationYear } },
        { graduation_year: cursor.graduationYear, id: { lt: cursor.id } },
      ],
    });
  }
  if (and.length > 0) where.AND = and;

  const rows = await prisma.alumni.findMany({
    where,
    include: {
      students: { select: STUDENT_IDENTITY_SELECT },
      alumni_employment: { orderBy: ALUMNI_EMPLOYMENT_ORDER, take: 1 },
    },
    orderBy: [{ graduation_year: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data[data.length - 1];
  return {
    // FR-012: a search/list never projects a phone number.
    data: redactAlumniContactPage(data),
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeCursor({ graduationYear: last.graduation_year, id: last.id })
          : null,
    },
  };
}
